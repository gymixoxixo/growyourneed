import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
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
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { getSafeHttpUrl } from "../../../shared/platform";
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

const router = Router();
router.use(protect);
router.use(restrictTo("teacher"));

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
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed || null;
}

function parseOptionalVideoLink(value: unknown): string | null | undefined {
  if (value === undefined) {
    return undefined;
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

// GET /api/teacher/meetings
router.get(
  "/",
  validate(teacherMeetingListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherSchoolId(req);
    const status =
      typeof req.query.status === "string"
        ? (req.query.status as TeacherMeetingStatus)
        : undefined;
    const upcoming =
      typeof req.query.upcoming === "string" ? req.query.upcoming : undefined;

    let sql = `SELECT id, title, with_name, meeting_type, meeting_date, start_time, duration_minutes, location, video_link, notes, teacher_id, status, school_id, created_at, updated_at FROM meetings WHERE teacher_id = ? AND school_id = ?`;
    const params: (string | number)[] = [req.user.id, schoolId];

    if (status) {
      sql += ` AND status = ?`;
      params.push(status);
    }

    if (upcoming === "true") {
      sql += ` AND meeting_date >= date('now')`;
    }

    sql += ` ORDER BY meeting_date ASC, start_time ASC`;

    const meetings = db.prepare(sql).all(...params) as TeacherMeeting[];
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
    const sql = `SELECT id, title, with_name, meeting_type, meeting_date, start_time, 
      duration_minutes, location, video_link, notes, teacher_id, status, school_id, 
      created_at, updated_at 
      FROM meetings 
      WHERE teacher_id = ? AND school_id = ? AND meeting_date >= date('now') AND status = 'scheduled'
      ORDER BY meeting_date ASC, start_time ASC`;

    const meetings = db
      .prepare(sql)
      .all(req.user.id, schoolId) as TeacherMeeting[];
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
    const hours = db
      .prepare(
        `SELECT id, teacher_id, day_of_week, start_time, end_time, location, enabled, school_id, created_at, updated_at
         FROM office_hours
         WHERE teacher_id = ? AND school_id = ?
         ORDER BY CASE day_of_week
           WHEN 'Monday' THEN 1 WHEN 'Tuesday' THEN 2 WHEN 'Wednesday' THEN 3
           WHEN 'Thursday' THEN 4 WHEN 'Friday' THEN 5 WHEN 'Saturday' THEN 6 WHEN 'Sunday' THEN 7
         END`,
      )
      .all(req.user.id, schoolId) as OfficeHourRow[];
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

    const saveAll = db.transaction(() => {
      db.prepare(
        "DELETE FROM office_hours WHERE teacher_id = ? AND school_id = ?",
      ).run(req.user.id, schoolId);

      const insert = db.prepare(
        `INSERT INTO office_hours (id, teacher_id, day_of_week, start_time, end_time, location, enabled, school_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      );

      for (const slot of slots) {
        insert.run(
          uuidv4(),
          req.user.id,
          slot.day_of_week,
          slot.start_time.trim() || "",
          slot.end_time.trim() || "",
          trimOptionalText(slot.location) ?? null,
          slot.enabled ? 1 : 0,
          schoolId,
        );
      }
    });

    saveAll();

    const updated = db
      .prepare(
        `SELECT id, teacher_id, day_of_week, start_time, end_time, location, enabled, school_id, created_at, updated_at
         FROM office_hours WHERE teacher_id = ? AND school_id = ?
         ORDER BY CASE day_of_week
           WHEN 'Monday' THEN 1 WHEN 'Tuesday' THEN 2 WHEN 'Wednesday' THEN 3
           WHEN 'Thursday' THEN 4 WHEN 'Friday' THEN 5 WHEN 'Saturday' THEN 6 WHEN 'Sunday' THEN 7
         END`,
      )
      .all(req.user.id, schoolId) as OfficeHourRow[];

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
    const meeting = db
      .prepare(
        "SELECT id, title, with_name, meeting_type, meeting_date, start_time, duration_minutes, location, video_link, notes, teacher_id, status, school_id, created_at, updated_at FROM meetings WHERE id = ? AND teacher_id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.id, schoolId) as
      | TeacherMeeting
      | undefined;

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

    db.prepare(
      `INSERT INTO meetings
        (id, title, with_name, meeting_type, meeting_date, start_time, duration_minutes, location, video_link, notes, teacher_id, status, school_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?)`,
    ).run(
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
    );

    const meeting = db
      .prepare(
        "SELECT id, title, with_name, meeting_type, meeting_date, start_time, duration_minutes, location, video_link, notes, teacher_id, status, school_id, created_at, updated_at FROM meetings WHERE id = ? AND school_id = ?",
      )
      .get(id, schoolId) as TeacherMeeting;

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
    const existing = db
      .prepare(
        "SELECT id FROM meetings WHERE id = ? AND teacher_id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.id, schoolId) as
      | { id: string }
      | undefined;

    if (!existing) throw new AppError("Meeting not found", 404);

    const payload = req.body as UpdateTeacherMeetingPayload;
    const updates: string[] = [];
    const values: Array<string | number | null> = [];

    const setField = (column: string, value: string | number | null) => {
      updates.push(`${column} = ?`);
      values.push(value);
    };

    if (payload.title !== undefined) {
      setField("title", payload.title.trim());
    }
    if (payload.with_name !== undefined) {
      setField("with_name", trimOptionalText(payload.with_name) ?? null);
    }
    if (payload.meeting_type !== undefined) {
      setField("meeting_type", payload.meeting_type);
    }
    if (payload.meeting_date !== undefined) {
      setField("meeting_date", payload.meeting_date.trim() || null);
    }
    if (payload.start_time !== undefined) {
      setField("start_time", payload.start_time.trim() || null);
    }
    if (payload.duration_minutes !== undefined) {
      setField("duration_minutes", payload.duration_minutes);
    }
    if (payload.location !== undefined) {
      setField("location", trimOptionalText(payload.location) ?? null);
    }
    if (payload.video_link !== undefined) {
      setField("video_link", parseOptionalVideoLink(payload.video_link) ?? null);
    }
    if (payload.notes !== undefined) {
      setField("notes", trimOptionalText(payload.notes) ?? null);
    }
    if (payload.status !== undefined) {
      setField("status", payload.status);
    }

    if (updates.length === 0) {
      throw new AppError("At least one meeting field is required", 400);
    }

    const now = new Date().toISOString();
    setField("updated_at", now);

    db.prepare(
      `UPDATE meetings SET ${updates.join(", ")}
       WHERE id = ? AND teacher_id = ? AND school_id = ?`,
    ).run(...values, req.params.id, req.user.id, schoolId);

    const meeting = db
      .prepare(
        "SELECT id, title, with_name, meeting_type, meeting_date, start_time, duration_minutes, location, video_link, notes, teacher_id, status, school_id, created_at, updated_at FROM meetings WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, schoolId) as TeacherMeeting;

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
    const existing = db
      .prepare(
        "SELECT id FROM meetings WHERE id = ? AND teacher_id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.id, schoolId) as
      | { id: string }
      | undefined;

    if (!existing) throw new AppError("Meeting not found", 404);

    db.prepare("DELETE FROM meetings WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );

    res.json({ status: "success", data: null });
  }),
);

export default router;
