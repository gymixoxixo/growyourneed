import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

interface ParentEventRow {
  id: string;
  title: string;
  description: string | null;
  event_type: string;
  start_date: string;
  end_date: string | null;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  organizer_id: string | null;
  target_audience: string;
  is_holiday: number;
  color: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const COLS = `id, title, description, event_type, start_date, end_date,
  start_time, end_time, location, organizer_id, target_audience,
  is_holiday, color, school_id, created_at, updated_at`;

const router = Router();
router.use(protect);

// GET /api/parent/events - parent-visible events for this school
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const events = db
      .prepare(
        `SELECT ${COLS}
         FROM school_events
         WHERE school_id = ?
           AND (target_audience = 'all' OR target_audience = 'parents')
         ORDER BY start_date ASC, COALESCE(start_time, '23:59') ASC, created_at DESC`,
      )
      .all(req.user.school_id) as ParentEventRow[];

    res.json({ status: "success", data: events });
  }),
);

export default router;
