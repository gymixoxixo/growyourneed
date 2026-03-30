import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface MeetingRow {
  id: string;
  title: string;
  with_name: string | null;
  meeting_type: "video" | "in-person" | "phone";
  meeting_date: string | null;
  start_time: string | null;
  duration_minutes: number | null;
  location: string | null;
  video_link: string | null;
  notes: string | null;
  teacher_id: string;
  status: "scheduled" | "completed" | "cancelled";
  school_id: string;
  created_at: string;
  updated_at: string;
}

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

// GET /api/teacher/meetings
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { status, upcoming } = req.query as {
      status?: string;
      upcoming?: string;
    };

    let sql = `SELECT id, title, with_name, meeting_type, meeting_date, start_time, duration_minutes, location, video_link, notes, teacher_id, status, school_id, created_at, updated_at FROM meetings WHERE teacher_id = ? AND school_id = ?`;
    const params: (string | number)[] = [req.user.id, req.user.school_id];

    if (status) {
      sql += ` AND status = ?`;
      params.push(status);
    }

    if (upcoming === "true") {
      sql += ` AND meeting_date >= date('now')`;
    }

    sql += ` ORDER BY meeting_date ASC, start_time ASC`;

    const meetings = db.prepare(sql).all(...params) as MeetingRow[];
    res.json({ status: "success", data: meetings });
  }),
);

// GET /api/teacher/meetings/upcoming — meetings scheduled for today and future
router.get(
  "/upcoming",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sql = `SELECT id, title, with_name, meeting_type, meeting_date, start_time, 
      duration_minutes, location, video_link, notes, teacher_id, status, school_id, 
      created_at, updated_at 
      FROM meetings 
      WHERE teacher_id = ? AND school_id = ? AND meeting_date >= date('now') AND status = 'scheduled'
      ORDER BY meeting_date ASC, start_time ASC`;

    const meetings = db
      .prepare(sql)
      .all(req.user.id, req.user.school_id) as MeetingRow[];
    res.json({ status: "success", data: meetings });
  }),
);

// GET /api/teacher/meetings/office-hours — teacher's office hours from dedicated table
router.get(
  "/office-hours",
  catchAsync(async (req: AuthRequest, res: Response) => {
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
      .all(req.user.id, req.user.school_id) as OfficeHourRow[];
    res.json({ status: "success", data: hours });
  }),
);

// PUT /api/teacher/meetings/office-hours — save all office hours (replace all)
router.put(
  "/office-hours",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { slots } = req.body as {
      slots: Array<{
        day_of_week: string;
        start_time: string;
        end_time: string;
        location?: string;
        enabled: boolean;
      }>;
    };

    if (!Array.isArray(slots))
      throw new AppError("slots array is required", 400);

    const validDays = [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ];

    const saveAll = db.transaction(() => {
      // Remove existing for this teacher
      db.prepare(
        "DELETE FROM office_hours WHERE teacher_id = ? AND school_id = ?",
      ).run(req.user.id, req.user.school_id);

      // Insert new entries
      const insert = db.prepare(
        `INSERT INTO office_hours (id, teacher_id, day_of_week, start_time, end_time, location, enabled, school_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      );

      for (const slot of slots) {
        if (!validDays.includes(slot.day_of_week)) continue;
        insert.run(
          uuidv4(),
          req.user.id,
          slot.day_of_week,
          slot.start_time || "",
          slot.end_time || "",
          slot.location || null,
          slot.enabled ? 1 : 0,
          req.user.school_id,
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
      .all(req.user.id, req.user.school_id) as OfficeHourRow[];

    res.json({ status: "success", data: updated });
  }),
);

// GET /api/teacher/meetings/:id
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const meeting = db
      .prepare(
        "SELECT id, title, with_name, meeting_type, meeting_date, start_time, duration_minutes, location, video_link, notes, teacher_id, status, school_id, created_at, updated_at FROM meetings WHERE id = ? AND teacher_id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.id, req.user.school_id) as
      | MeetingRow
      | undefined;

    if (!meeting) throw new AppError("Meeting not found", 404);
    res.json({ status: "success", data: meeting });
  }),
);

// POST /api/teacher/meetings
router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      title,
      with_name,
      meeting_type = "in-person",
      meeting_date,
      start_time,
      duration_minutes,
      location,
      video_link,
      notes,
    } = req.body as {
      title: string;
      with_name?: string;
      meeting_type?: string;
      meeting_date?: string;
      start_time?: string;
      duration_minutes?: number;
      location?: string;
      video_link?: string;
      notes?: string;
    };

    if (!title?.trim()) throw new AppError("Title is required", 400);

    const id = uuidv4();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO meetings
        (id, title, with_name, meeting_type, meeting_date, start_time, duration_minutes, location, video_link, notes, teacher_id, status, school_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?)`,
    ).run(
      id,
      title.trim(),
      with_name ?? null,
      meeting_type,
      meeting_date ?? null,
      start_time ?? null,
      duration_minutes ?? null,
      location ?? null,
      video_link ?? null,
      notes ?? null,
      req.user.id,
      req.user.school_id,
      now,
      now,
    );

    const meeting = db
      .prepare(
        "SELECT id, title, with_name, meeting_type, meeting_date, start_time, duration_minutes, location, video_link, notes, teacher_id, status, school_id, created_at, updated_at FROM meetings WHERE id = ? AND school_id = ?",
      )
      .get(id, req.user.school_id) as MeetingRow;

    res.status(201).json({ status: "success", data: meeting });
  }),
);

// PUT /api/teacher/meetings/:id
router.put(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        "SELECT id FROM meetings WHERE id = ? AND teacher_id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.id, req.user.school_id) as
      | { id: string }
      | undefined;

    if (!existing) throw new AppError("Meeting not found", 404);

    const {
      title,
      with_name,
      meeting_type,
      meeting_date,
      start_time,
      duration_minutes,
      location,
      video_link,
      notes,
      status,
    } = req.body as Partial<{
      title: string;
      with_name: string;
      meeting_type: string;
      meeting_date: string;
      start_time: string;
      duration_minutes: number;
      location: string;
      video_link: string;
      notes: string;
      status: string;
    }>;

    const now = new Date().toISOString();

    db.prepare(
      `UPDATE meetings SET
        title = COALESCE(?, title),
        with_name = COALESCE(?, with_name),
        meeting_type = COALESCE(?, meeting_type),
        meeting_date = COALESCE(?, meeting_date),
        start_time = COALESCE(?, start_time),
        duration_minutes = COALESCE(?, duration_minutes),
        location = COALESCE(?, location),
        video_link = COALESCE(?, video_link),
        notes = COALESCE(?, notes),
        status = COALESCE(?, status),
        updated_at = ?
       WHERE id = ? AND school_id = ?`,
    ).run(
      title ?? null,
      with_name ?? null,
      meeting_type ?? null,
      meeting_date ?? null,
      start_time ?? null,
      duration_minutes ?? null,
      location ?? null,
      video_link ?? null,
      notes ?? null,
      status ?? null,
      now,
      req.params.id,
      req.user.school_id,
    );

    const meeting = db
      .prepare(
        "SELECT id, title, with_name, meeting_type, meeting_date, start_time, duration_minutes, location, video_link, notes, teacher_id, status, school_id, created_at, updated_at FROM meetings WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.school_id) as MeetingRow;

    res.json({ status: "success", data: meeting });
  }),
);

// DELETE /api/teacher/meetings/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        "SELECT id FROM meetings WHERE id = ? AND teacher_id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.id, req.user.school_id) as
      | { id: string }
      | undefined;

    if (!existing) throw new AppError("Meeting not found", 404);

    db.prepare("DELETE FROM meetings WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );

    res.json({ status: "success", data: null });
  }),
);

export default router;
