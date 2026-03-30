import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { serviceHourCreateSchema } from "../../validations";

interface ServiceHourRow {
  id: string;
  user_id: string;
  user_type: "student" | "parent" | "staff";
  activity: string;
  hours: number;
  activity_date: string;
  verified: number;
  verified_by: string | null;
  notes: string | null;
  school_id: string;
  created_at: string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "staff"));

// GET /api/admin/volunteer-hours
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { user_type, user_id, verified } = req.query as {
      user_type?: string;
      user_id?: string;
      verified?: string;
    };
    let sql = `SELECT h.*, u.name AS user_name FROM service_hours h
               JOIN users u ON u.id = h.user_id WHERE h.school_id = ?`;
    const params: string[] = [req.user.school_id];
    if (user_type) {
      sql += ` AND h.user_type = ?`;
      params.push(user_type);
    }
    if (user_id) {
      sql += ` AND h.user_id = ?`;
      params.push(user_id);
    }
    if (verified !== undefined) {
      sql += ` AND h.verified = ?`;
      params.push(verified === "true" ? "1" : "0");
    }
    sql += ` ORDER BY h.activity_date DESC`;
    const hours = db.prepare(sql).all(...params);
    res.json({ status: "success", data: hours });
  }),
);

// GET /api/admin/volunteer-hours/leaderboard
router.get(
  "/leaderboard",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const board = db
      .prepare(
        `SELECT h.user_id, h.user_type, u.name AS user_name,
                SUM(h.hours) AS total_hours, COUNT(*) AS activity_count
         FROM service_hours h JOIN users u ON u.id = h.user_id
         WHERE h.school_id = ? AND h.verified = 1
         GROUP BY h.user_id ORDER BY total_hours DESC LIMIT 20`,
      )
      .all(req.user.school_id);
    res.json({ status: "success", data: board });
  }),
);

// POST /api/admin/volunteer-hours
router.post(
  "/",
  validate(serviceHourCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { user_id, user_type, activity, hours, activity_date, notes } =
      req.body as {
        user_id: string;
        user_type: string;
        activity: string;
        hours: number;
        activity_date: string;
        notes?: string;
      };
    if (!user_id || !user_type || !activity || !hours || !activity_date)
      throw new AppError(
        "user_id, user_type, activity, hours, activity_date are required",
        400,
      );
    const validTypes = ["student", "parent", "staff"];
    if (!validTypes.includes(user_type))
      throw new AppError("Invalid user_type", 400);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO service_hours (id, user_id, user_type, activity, hours, activity_date, notes, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      user_id,
      user_type,
      activity,
      hours,
      activity_date,
      notes ?? null,
      req.user.school_id,
    );

    const record = db
      .prepare(
        `SELECT id, user_id, user_type, activity, hours, activity_date, verified, verified_by, notes, school_id, created_at FROM service_hours WHERE id = ?`,
      )
      .get(id) as ServiceHourRow;
    res.status(201).json({ status: "success", data: record });
  }),
);

// PATCH /api/admin/volunteer-hours/:id/verify
router.patch(
  "/:id/verify",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(`SELECT id FROM service_hours WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!existing) throw new AppError("Record not found", 404);
    db.prepare(
      `UPDATE service_hours SET verified = 1, verified_by = ? WHERE id = ?`,
    ).run(req.user.id, req.params.id);
    res.json({ status: "success", data: null });
  }),
);

// DELETE /api/admin/volunteer-hours/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(`SELECT id FROM service_hours WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!existing) throw new AppError("Record not found", 404);
    db.prepare(`DELETE FROM service_hours WHERE id = ?`).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
