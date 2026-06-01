import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import {
  normalizeDayOfWeek,
  requireTimetableSchoolId,
} from "../../services/timetable-conflicts";
import { catchAsync } from "../../utils/error-handler";

interface TimetableSlotRow {
  id: string;
  course_id: string;
  course_name: string | null;
  course_code: string | null;
  teacher_id: string;
  room: string | null;
  day_of_week: string;
  period: number | null;
  start_time: string | null;
  end_time: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

type WeekSchedule = Record<string, TimetableSlotRow[]>;

const COLS = `ts.id, ts.course_id,
  c.name AS course_name, c.code AS course_code,
  ts.teacher_id, ts.room, ts.day_of_week, ts.period,
  ts.start_time, ts.end_time,
  ts.school_id, ts.created_at, ts.updated_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("teacher"));

// GET /api/teacher/schedule — all timetable slots for this teacher
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTimetableSchoolId(req.user);
    const day =
      typeof req.query.day_of_week === "string"
        ? normalizeDayOfWeek(req.query.day_of_week)
        : undefined;

    let query = `SELECT ${COLS}
      FROM timetable_slots ts
      LEFT JOIN courses c ON ts.course_id = c.id AND ts.school_id = c.school_id
      WHERE ts.school_id = ? AND ts.teacher_id = ?`;
    const params: (string | number)[] = [schoolId, req.user.id];

    if (day) {
      query += " AND ts.day_of_week = ?";
      params.push(day);
    }
    query += " ORDER BY ts.day_of_week, ts.period";

    const data = db.prepare(query).all(...params) as TimetableSlotRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/schedule/week — slots grouped by day_of_week
router.get(
  "/week",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const slots = db
      .prepare(
        `SELECT ${COLS}
         FROM timetable_slots ts
         LEFT JOIN courses c ON ts.course_id = c.id AND ts.school_id = c.school_id
         WHERE ts.school_id = ? AND ts.teacher_id = ?
         ORDER BY ts.day_of_week, ts.period`,
      )
      .all(requireTimetableSchoolId(req.user), req.user.id) as TimetableSlotRow[];

    const week = slots.reduce<WeekSchedule>((acc, slot) => {
      const day = slot.day_of_week;
      if (!acc[day]) acc[day] = [];
      acc[day].push(slot);
      return acc;
    }, {});

    res.json({ status: "success", data: week });
  }),
);

export default router;
