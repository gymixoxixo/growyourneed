import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { getSafeHttpUrl } from "../../../shared/platform";
import type {
  CreateTeacherMeetingPayload,
  SaveTeacherOfficeHourSlotPayload,
  TeacherMeeting,
  TeacherMeetingListResponse,
  TeacherMeetingResponse,
  TeacherMeetingStatus,
  TeacherOfficeHourSlot,
  TeacherOfficeHoursResponse,
  UpdateTeacherMeetingPayload,
} from "../../../shared/teacher-meetings";
import { knex, qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  teacherMeetingCreateSchema,
  teacherMeetingIdParamSchema,
  teacherMeetingListQuerySchema,
  teacherMeetingUpdateSchema,
  teacherOfficeHoursSaveSchema,
} from "../../validations";

interface OfficeHourRow {
  id: string;
  teacher_id: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  location: string | null;
  enabled: number;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface MeetingUpdateFields {
  updates: string[];
  values: Array<string | number | null>;
}

interface MeetingUpdateSpec {
  column: string;
  value: string | number | null | undefined;
}

const router = Router();
router.use(protect);
router.use(restrictTo("teacher"));

const meetingSelectColumns =
  "id, title, with_name, meeting_type, meeting_date, start_time, duration_minutes, location, video_link, notes, teacher_id, status, school_id, created_at, updated_at";

const officeHourSelectColumns =
  "id, teacher_id, day_of_week, start_time, end_time, location, enabled, school_id, created_at, updated_at";

const officeHourOrderSql = `CASE day_of_week
  WHEN 'Monday' THEN 1 WHEN 'Tuesday' THEN 2 WHEN 'Wednesday' THEN 3
  WHEN 'Thursday' THEN 4 WHEN 'Friday' THEN 5 WHEN 'Saturday' THEN 6 WHEN 'Sunday' THEN 7
END`;

function requireTeacherSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("Teacher school context is required", 403);
  }

  return req.user.school_id;
}

function toMeeting(row: TeacherMeeting): TeacherMeeting {
  return {
    ...row,
    video_link: getSafeHttpUrl(row.video_link),
  };
}

function toOfficeHour(row: OfficeHourRow): TeacherOfficeHourSlot {
  return {
    ...row,
    enabled: Boolean(row.enabled),
  };
}

function trimOptionalText(value: string | undefined): string | null | undefined {
  if (value === undefined) {
    return;
  }

  const trimmed = value.trim();
  return trimmed || null;
}

function parseOptionalVideoLink(value: unknown): string | null | undefined {
  if (value === undefined) {
    return;
  }
  if (value === null || value === "") {
    return null;
  }
  if (typeof value !== "string") {
    throw new AppError("Video link must be text", 400);
  }

  const safeLink = getSafeHttpUrl(value);
  if (!safeLink) {
    throw new AppError("Video link must be an http(s) URL", 400);
  }

  return safeLink;
}

function addMeetingUpdateField(
  fields: MeetingUpdateFields,
  column: string,
  value: string | number | null,
) {
  fields.updates.push(`${column} = ?`);
  fields.values.push(value);
}

function buildMeetingUpdateFields(payload: UpdateTeacherMeetingPayload): MeetingUpdateFields {
  const fields: MeetingUpdateFields = { updates: [], values: [] };
  const specs: MeetingUpdateSpec[] = [
    { column: "title", value: payload.title?.trim() },
    { column: "with_name", value: trimOptionalText(payload.with_name) },
    { column: "meeting_type", value: payload.meeting_type },
    { column: "meeting_date", value: trimOptionalText(payload.meeting_date) },
    { column: "start_time", value: trimOptionalText(payload.start_time) },
    { column: "duration_minutes", value: payload.duration_minutes },
    { column: "location", value: trimOptionalText(payload.location) },
    { column: "video_link", value: parseOptionalVideoLink(payload.video_link) },
    { column: "notes", value: trimOptionalText(payload.notes) },
    { column: "status", value: payload.status },
  ];

  for (const spec of specs) {
    if (spec.value !== undefined) {
      addMeetingUpdateField(fields, spec.column, spec.value);
    }
  }

  if (fields.updates.length === 0) {
    throw new AppError("At least one meeting field is required", 400);
  }

  addMeetingUpdateField(fields, "updated_at", new Date().toISOString());
  return fields;
}

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

async function readTeacherMeeting(
  meetingId: string,
  teacherId: string,
  schoolId: string,
): Promise<TeacherMeeting | undefined> {
  return qGet<TeacherMeeting>(
    `SELECT ${meetingSelectColumns}
     FROM meetings
     WHERE id = ? AND teacher_id = ? AND school_id = ?`,
    [meetingId, teacherId, schoolId],
  );
}

async function listOfficeHours(teacherId: string, schoolId: string): Promise<OfficeHourRow[]> {
  return qAll<OfficeHourRow>(
    `SELECT ${officeHourSelectColumns}
     FROM office_hours
     WHERE teacher_id = ? AND school_id = ?
     ORDER BY ${officeHourOrderSql}`,
    [teacherId, schoolId],
  );
}

// GET /api/teacher/meetings
router.get(
  "/",
  validate(teacherMeetingListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherSchoolId(req);
    const status =
      typeof req.query.status === "string" ? (req.query.status as TeacherMeetingStatus) : undefined;
    const upcoming = typeof req.query.upcoming === "string" ? req.query.upcoming : undefined;

    let sql = `SELECT ${meetingSelectColumns} FROM meetings WHERE teacher_id = ? AND school_id = ?`;
    const params: (string | number)[] = [req.user.id, schoolId];

    if (status) {
      sql += ` AND status = ?`;
      params.push(status);
    }

    if (upcoming === "true") {
      sql += ` AND meeting_date >= ?`;
      params.push(getTodayIsoDate());
    }

    sql += ` ORDER BY meeting_date ASC, start_time ASC`;

    const meetings = await qAll<TeacherMeeting>(sql, params);
    const response: TeacherMeetingListResponse = {
      status: "success",
      data: meetings.map(toMeeting),
    };
    res.json(response);
  }),
);

// GET /api/teacher/meetings/upcoming — meetings scheduled for today and future
router.get(
  "/upcoming",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherSchoolId(req);
    const sql = `SELECT ${meetingSelectColumns}
      FROM meetings 
      WHERE teacher_id = ? AND school_id = ? AND meeting_date >= ? AND status = 'scheduled'
      ORDER BY meeting_date ASC, start_time ASC`;

    const meetings = await qAll<TeacherMeeting>(sql, [req.user.id, schoolId, getTodayIsoDate()]);
    const response: TeacherMeetingListResponse = {
      status: "success",
      data: meetings.map(toMeeting),
    };
    res.json(response);
  }),
);

// GET /api/teacher/meetings/office-hours — teacher's office hours from dedicated table
router.get(
  "/office-hours",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherSchoolId(req);
    const hours = await listOfficeHours(req.user.id, schoolId);
    const response: TeacherOfficeHoursResponse = {
      status: "success",
      data: hours.map(toOfficeHour),
    };
    res.json(response);
  }),
);

// PUT /api/teacher/meetings/office-hours — save all office hours (replace all)
router.put(
  "/office-hours",
  validate(teacherOfficeHoursSaveSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherSchoolId(req);
    const { slots } = req.body as { slots: SaveTeacherOfficeHourSlotPayload[] };

    await knex.transaction(async (trx) => {
      await trx.raw("DELETE FROM office_hours WHERE teacher_id = ? AND school_id = ?", [
        req.user.id,
        schoolId,
      ]);

      const insertSql = `INSERT INTO office_hours (id, teacher_id, day_of_week, start_time, end_time, location, enabled, school_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;

      for (const slot of slots) {
        await trx.raw(insertSql, [
          uuidv4(),
          req.user.id,
          slot.day_of_week,
          slot.start_time.trim() || "",
          slot.end_time.trim() || "",
          trimOptionalText(slot.location) ?? null,
          slot.enabled ? 1 : 0,
          schoolId,
        ]);
      }
    });

    const updated = await listOfficeHours(req.user.id, schoolId);
    const response: TeacherOfficeHoursResponse = {
      status: "success",
      data: updated.map(toOfficeHour),
    };
    res.json(response);
  }),
);

// GET /api/teacher/meetings/:id
router.get(
  "/:id",
  validate(teacherMeetingIdParamSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherSchoolId(req);
    const meeting = await readTeacherMeeting(req.params.id, req.user.id, schoolId);

    if (!meeting) throw new AppError("Meeting not found", 404);
    const response: TeacherMeetingResponse = {
      status: "success",
      data: toMeeting(meeting),
    };
    res.json(response);
  }),
);

// POST /api/teacher/meetings
router.post(
  "/",
  validate(teacherMeetingCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherSchoolId(req);
    const payload = req.body as CreateTeacherMeetingPayload;
    const safeVideoLink = parseOptionalVideoLink(payload.video_link) ?? null;
    const id = uuidv4();
    const now = new Date().toISOString();

    await qRun(
      `INSERT INTO meetings
        (id, title, with_name, meeting_type, meeting_date, start_time, duration_minutes, location, video_link, notes, teacher_id, status, school_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?)`,
      [
        id,
        payload.title.trim(),
        trimOptionalText(payload.with_name) ?? null,
        payload.meeting_type ?? "in-person",
        payload.meeting_date?.trim() || null,
        payload.start_time?.trim() || null,
        payload.duration_minutes ?? null,
        trimOptionalText(payload.location) ?? null,
        safeVideoLink,
        trimOptionalText(payload.notes) ?? null,
        req.user.id,
        schoolId,
        now,
        now,
      ],
    );

    const meeting = await readTeacherMeeting(id, req.user.id, schoolId);
    if (!meeting) throw new AppError("Meeting was not saved", 500);

    const response: TeacherMeetingResponse = {
      status: "success",
      data: toMeeting(meeting),
    };
    res.status(201).json(response);
  }),
);

// PUT /api/teacher/meetings/:id
router.put(
  "/:id",
  validate(teacherMeetingUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherSchoolId(req);
    const existing = await qGet<{ id: string }>(
      "SELECT id FROM meetings WHERE id = ? AND teacher_id = ? AND school_id = ?",
      [req.params.id, req.user.id, schoolId],
    );

    if (!existing) throw new AppError("Meeting not found", 404);

    const { updates, values } = buildMeetingUpdateFields(req.body as UpdateTeacherMeetingPayload);

    await qRun(
      `UPDATE meetings SET ${updates.join(", ")}
       WHERE id = ? AND teacher_id = ? AND school_id = ?`,
      [...values, req.params.id, req.user.id, schoolId],
    );

    const meeting = await readTeacherMeeting(req.params.id, req.user.id, schoolId);
    if (!meeting) throw new AppError("Meeting not found", 404);

    const response: TeacherMeetingResponse = {
      status: "success",
      data: toMeeting(meeting),
    };
    res.json(response);
  }),
);

// DELETE /api/teacher/meetings/:id
router.delete(
  "/:id",
  validate(teacherMeetingIdParamSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherSchoolId(req);
    const existing = await qGet<{ id: string }>(
      "SELECT id FROM meetings WHERE id = ? AND teacher_id = ? AND school_id = ?",
      [req.params.id, req.user.id, schoolId],
    );

    if (!existing) throw new AppError("Meeting not found", 404);

    await qRun("DELETE FROM meetings WHERE id = ? AND teacher_id = ? AND school_id = ?", [
      req.params.id,
      req.user.id,
      schoolId,
    ]);

    res.json({ status: "success", data: null });
  }),
);

export default router;
