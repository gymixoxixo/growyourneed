import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import type {
  AdminEventDeleteResult,
  AdminSchoolEvent,
} from "../../shared/admin-events";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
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

interface EventIdentityRow {
  id: string;
  target_audience: AdminSchoolEvent["target_audience"];
  start_date: string;
}

interface UserSchoolRow {
  id: string;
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

function getEventById(id: string, schoolId: string): AdminSchoolEvent | undefined {
  return db
    .prepare(
      `SELECT ${EVENT_COLUMNS}
       FROM school_events
       WHERE id = ? AND school_id = ?`,
    )
    .get(id, schoolId) as AdminSchoolEvent | undefined;
}

function assertOrganizerBelongsToSchool(
  organizerId: string | null,
  schoolId: string,
) {
  if (!organizerId) return;
  const organizer = db
    .prepare("SELECT id FROM users WHERE id = ? AND school_id = ?")
    .get(organizerId, schoolId) as UserSchoolRow | undefined;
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

    if (queryFilters.month && queryFilters.year) {
      query +=
        " AND strftime('%m', start_date) = ? AND strftime('%Y', start_date) = ?";
      params.push(
        String(queryFilters.month).padStart(2, "0"),
        String(queryFilters.year),
      );
    } else if (queryFilters.year) {
      query += " AND strftime('%Y', start_date) = ?";
      params.push(String(queryFilters.year));
    }

    query += " ORDER BY start_date ASC, COALESCE(start_time, '') ASC";
    const data = db.prepare(query).all(...params) as AdminSchoolEvent[];
    res.json({ status: "success", data });
  }),
);

router.get(
  "/upcoming/list",
  validate(eventUpcomingSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = db
      .prepare(
        `SELECT ${EVENT_COLUMNS}
         FROM school_events
         WHERE school_id = ? AND start_date >= date('now')
         ORDER BY start_date ASC, COALESCE(start_time, '') ASC
         LIMIT 20`,
      )
      .all(schoolId) as AdminSchoolEvent[];
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(eventIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = getEventById(req.params.id, schoolId);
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
    assertOrganizerBelongsToSchool(organizerId, schoolId);

    const id = uuidv4();
    const eventType = body.event_type ?? "academic";
    const targetAudience = body.target_audience ?? "all";
    const endDate = normalizeOptionalDate(body.end_date) ?? body.start_date;

    db.prepare(
      `INSERT INTO school_events (
         id, title, description, event_type, start_date, start_time, end_date,
         end_time, location, organizer_id, target_audience, is_holiday, color,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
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
    );

    const data = getEventById(id, schoolId);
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
    const existing = getEventById(req.params.id, schoolId);
    if (!existing) throw new AppError("Event not found", 404);

    const body = parseEventUpdate(req);
    const organizerId =
      body.organizer_id !== undefined
        ? normalizeOptionalId(body.organizer_id)
        : existing.organizer_id;
    assertOrganizerBelongsToSchool(organizerId, schoolId);

    const title = body.title ?? existing.title;
    const eventType = body.event_type ?? existing.event_type;
    const startDate = body.start_date ?? existing.start_date;
    const targetAudience = body.target_audience ?? existing.target_audience;

    db.prepare(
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
    ).run(
      title,
      body.description !== undefined
        ? normalizeOptionalText(body.description)
        : existing.description,
      eventType,
      startDate,
      body.start_time !== undefined
        ? normalizeOptionalTime(body.start_time)
        : existing.start_time,
      body.end_date !== undefined
        ? normalizeOptionalDate(body.end_date)
        : existing.end_date,
      body.end_time !== undefined
        ? normalizeOptionalTime(body.end_time)
        : existing.end_time,
      body.location !== undefined
        ? normalizeOptionalText(body.location)
        : existing.location,
      organizerId,
      targetAudience,
      body.is_holiday !== undefined
        ? body.is_holiday
          ? 1
          : 0
        : existing.is_holiday,
      body.color ?? existing.color,
      req.params.id,
      schoolId,
    );

    const data = getEventById(req.params.id, schoolId);
    if (!data) throw new AppError("Updated event could not be loaded", 500);

    emitToSchool(schoolId, "event:updated", {
      id: req.params.id,
      target_audience: targetAudience,
      start_date: startDate,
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
    const existing = db
      .prepare(
        `SELECT id, target_audience, start_date
         FROM school_events
         WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, schoolId) as EventIdentityRow | undefined;
    if (!existing) throw new AppError("Event not found", 404);

    db.prepare("DELETE FROM school_events WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );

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
