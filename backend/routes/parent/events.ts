import { type Response, Router } from "express";
import type { ParentEvent, ParentEventListResponse } from "../../../shared/parent-events";
import db from "../../db";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { parentEventsListSchema } from "../../validations";

const COLS = `id, title, description, event_type, start_date, end_date,
  start_time, end_time, location, organizer_id, target_audience,
  is_holiday, color, school_id, created_at, updated_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("parent"));

// GET /api/parent/events - parent-visible events for this school
router.get(
  "/",
  validate(parentEventsListSchema),
  catchAsync(async (req: AuthRequest, res: Response<ParentEventListResponse>) => {
    if (!req.user.school_id) {
      throw new AppError("Parent school scope is required.", 403);
    }

    const events = db
      .prepare(
        `SELECT ${COLS}
         FROM school_events
         WHERE school_id = ?
           AND (target_audience = 'all' OR target_audience = 'parents')
         ORDER BY start_date ASC, COALESCE(start_time, '23:59') ASC, created_at DESC`,
      )
      .all(req.user.school_id) as ParentEvent[];

    res.json({ status: "success", data: events });
  }),
);

export default router;
