import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type { z } from "zod";
import type { AdminEventDeleteResult, AdminSchoolEvent } from "../../shared/admin-events";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitToSchool } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  eventCreateSchema,
  eventIdSchema,
  eventListSchema,
  eventUpcomingSchema,
  eventUpdateSchema,
} from "../validations";

const EVENT_COLUMNS =
  "id, title, description, event_type, start_date, start_time, end_date, end_time, location, organizer_id, target_audience, is_holiday, color, school_id, created_at, updated_at";

type EventListQuery = NonNullable<z.infer<typeof eventListSchema>["query"]>;
type EventCreateBody = z.infer<typeof eventCreateSchema>["body"];
type EventUpdateBody = z.infer<typeof eventUpdateSchema>["body"];
type NumericValue = number | string;

interface DbAdminSchoolEvent extends Omit<AdminSchoolEvent, "is_holiday"> {
  is_holiday: NumericValue;
}

interface EventIdentityRow {
  id: string;
  target_audience: AdminSchoolEvent["target_audience"];
  start_date: string;
}

interface UserSchoolRow {
  id: string;
}

interface DateRange {
  start: string;
  endExclusive: string;
}

interface EventUpdateValues {
  title: string;
  description: string | null;
  eventType: AdminSchoolEvent["event_type"];
  startDate: string;
  startTime: string | null;
  endDate: string | null;
  endTime: string | null;
  location: string | null;
  organizerId: string | null;
  targetAudience: AdminSchoolEvent["target_audience"];
  isHoliday: number;
  color: string;
}

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function parseEventList(req: AuthRequest): EventListQuery {
  return (
    eventListSchema.parse({
      params: req.params,
      query: req.query,
      body: req.body,
    }).query ?? {}
  );
}

function parseEventCreate(req: AuthRequest): EventCreateBody {
  return eventCreateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseEventUpdate(req: AuthRequest): EventUpdateBody {
  return eventUpdateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function normalizeOptionalText(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeOptionalId(value: string | undefined): string | null {
  if (value === undefined) return null;
  return value.trim().length > 0 ? value : null;
}

function normalizeOptionalDate(value: string | undefined): string | null {
  if (value === undefined) return null;
  return value.trim().length > 0 ? value : null;
}

function normalizeOptionalTime(value: string | undefined): string | null {
  if (value === undefined) return null;
  return value.trim().length > 0 ? value : null;
}

function textUpdateValue(value: string | undefined, existing: string | null): string | null {
  return value !== undefined ? normalizeOptionalText(value) : existing;
}

function dateUpdateValue(value: string | undefined, existing: string | null): string | null {
  return value !== undefined ? normalizeOptionalDate(value) : existing;
}

function timeUpdateValue(value: string | undefined, existing: string | null): string | null {
  return value !== undefined ? normalizeOptionalTime(value) : existing;
}

function buildEventUpdateValues(
  body: EventUpdateBody,
  existing: AdminSchoolEvent,
): EventUpdateValues {
  return {
    title: body.title ?? existing.title,
    description: textUpdateValue(body.description, existing.description),
    eventType: body.event_type ?? existing.event_type,
    startDate: body.start_date ?? existing.start_date,
    startTime: timeUpdateValue(body.start_time, existing.start_time),
    endDate: dateUpdateValue(body.end_date, existing.end_date),
    endTime: timeUpdateValue(body.end_time, existing.end_time),
    location: textUpdateValue(body.location, existing.location),
    organizerId:
      body.organizer_id !== undefined
        ? normalizeOptionalId(body.organizer_id)
        : existing.organizer_id,
    targetAudience: body.target_audience ?? existing.target_audience,
    isHoliday: body.is_holiday !== undefined ? (body.is_holiday ? 1 : 0) : existing.is_holiday,
    color: body.color ?? existing.color,
  };
}

function toNumber(value: NumericValue): number {
  return typeof value === "number" ? value : Number(value);
}

function normalizeEvent(row: DbAdminSchoolEvent): AdminSchoolEvent {
  return {
    ...row,
    is_holiday: toNumber(row.is_holiday),
  };
}

function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function monthDateRange(year: number, month: number): DateRange {
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  return {
    start: isoDate(year, month, 1),
    endExclusive: isoDate(nextYear, nextMonth, 1),
  };
}

function yearDateRange(year: number): DateRange {
  return {
    start: isoDate(year, 1, 1),
    endExclusive: isoDate(year + 1, 1, 1),
  };
}

function applyDateFilters(
  query: string,
  params: (string | number)[],
  queryFilters: EventListQuery,
): string {
  let nextQuery = query;
  const range =
    queryFilters.month && queryFilters.year
      ? monthDateRange(queryFilters.year, queryFilters.month)
      : queryFilters.year
        ? yearDateRange(queryFilters.year)
        : null;

  if (range) {
    nextQuery += " AND start_date >= ? AND start_date < ?";
    params.push(range.start, range.endExclusive);
  }

  return nextQuery;
}

async function getEventById(id: string, schoolId: string): Promise<AdminSchoolEvent | undefined> {
  const row = await qGet<DbAdminSchoolEvent>(
    `SELECT ${EVENT_COLUMNS}
     FROM school_events
     WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );

  return row ? normalizeEvent(row) : undefined;
}

async function assertOrganizerBelongsToSchool(organizerId: string | null, schoolId: string) {
  if (!organizerId) return;
  const organizer = await qGet<UserSchoolRow>(
    "SELECT id FROM users WHERE id = ? AND school_id = ?",
    [organizerId, schoolId],
  );
  if (!organizer) {
    throw new AppError("Organizer not found", 404);
  }
}

function getDeleteResult(id: string): AdminEventDeleteResult {
  return { id };
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

router.get(
  "/",
  validate(eventListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const queryFilters = parseEventList(req);
    let query = `SELECT ${EVENT_COLUMNS} FROM school_events WHERE school_id = ?`;
    const params: (string | number)[] = [schoolId];

    if (queryFilters.event_type) {
      query += " AND event_type = ?";
      params.push(queryFilters.event_type);
    }

    if (queryFilters.is_holiday !== undefined) {
      query += " AND is_holiday = ?";
      params.push(queryFilters.is_holiday ? 1 : 0);
    }

    query = applyDateFilters(query, params, queryFilters);

    query += " ORDER BY start_date ASC, COALESCE(start_time, '') ASC";
    const rows = await qAll<DbAdminSchoolEvent>(query, params);
    const data = rows.map(normalizeEvent);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/upcoming/list",
  validate(eventUpcomingSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const today = new Date().toISOString().slice(0, 10);
    const rows = await qAll<DbAdminSchoolEvent>(
      `SELECT ${EVENT_COLUMNS}
       FROM school_events
       WHERE school_id = ? AND start_date >= ?
       ORDER BY start_date ASC, COALESCE(start_time, '') ASC
       LIMIT 20`,
      [schoolId, today],
    );
    const data = rows.map(normalizeEvent);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(eventIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await getEventById(req.params.id, schoolId);
    if (!data) throw new AppError("Event not found", 404);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(eventCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const body = parseEventCreate(req);
    const organizerId = normalizeOptionalId(body.organizer_id);
    await assertOrganizerBelongsToSchool(organizerId, schoolId);

    const id = uuidv4();
    const eventType = body.event_type ?? "academic";
    const targetAudience = body.target_audience ?? "all";
    const endDate = normalizeOptionalDate(body.end_date) ?? body.start_date;

    await qRun(
      `INSERT INTO school_events (
         id, title, description, event_type, start_date, start_time, end_date,
         end_time, location, organizer_id, target_audience, is_holiday, color,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.title,
        normalizeOptionalText(body.description),
        eventType,
        body.start_date,
        normalizeOptionalTime(body.start_time),
        endDate,
        normalizeOptionalTime(body.end_time),
        normalizeOptionalText(body.location),
        organizerId,
        targetAudience,
        body.is_holiday ? 1 : 0,
        body.color ?? "#4F46E5",
        schoolId,
      ],
    );

    const data = await getEventById(id, schoolId);
    if (!data) throw new AppError("Created event could not be loaded", 500);

    emitToSchool(schoolId, "event:created", {
      id,
      target_audience: targetAudience,
      start_date: body.start_date,
      action: "created",
    });
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(eventUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getEventById(req.params.id, schoolId);
    if (!existing) throw new AppError("Event not found", 404);

    const body = parseEventUpdate(req);
    const updateValues = buildEventUpdateValues(body, existing);
    await assertOrganizerBelongsToSchool(updateValues.organizerId, schoolId);

    await qRun(
      `UPDATE school_events
       SET title = ?,
           description = ?,
           event_type = ?,
           start_date = ?,
           start_time = ?,
           end_date = ?,
           end_time = ?,
           location = ?,
           organizer_id = ?,
           target_audience = ?,
           is_holiday = ?,
           color = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        updateValues.title,
        updateValues.description,
        updateValues.eventType,
        updateValues.startDate,
        updateValues.startTime,
        updateValues.endDate,
        updateValues.endTime,
        updateValues.location,
        updateValues.organizerId,
        updateValues.targetAudience,
        updateValues.isHoliday,
        updateValues.color,
        req.params.id,
        schoolId,
      ],
    );

    const data = await getEventById(req.params.id, schoolId);
    if (!data) throw new AppError("Updated event could not be loaded", 500);

    emitToSchool(schoolId, "event:updated", {
      id: req.params.id,
      target_audience: updateValues.targetAudience,
      start_date: updateValues.startDate,
      action: "updated",
    });
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(eventIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await qGet<EventIdentityRow>(
      `SELECT id, target_audience, start_date
       FROM school_events
       WHERE id = ? AND school_id = ?`,
      [req.params.id, schoolId],
    );
    if (!existing) throw new AppError("Event not found", 404);

    await qRun("DELETE FROM school_events WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);

    emitToSchool(schoolId, "event:deleted", {
      id: existing.id,
      target_audience: existing.target_audience,
      start_date: existing.start_date,
      action: "deleted",
    });
    res.json({ status: "success", data: getDeleteResult(req.params.id) });
  }),
);

export default router;
