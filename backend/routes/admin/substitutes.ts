import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  substituteAssignSchema,
  substituteCreateSchema,
} from "../../validations";

interface SubRequestRow {
  id: string;
  teacher_id: string;
  request_date: string;
  class_ids_json: string;
  reason: string | null;
  notes: string | null;
  substitute_id: string | null;
  status: "open" | "filled" | "cancelled";
  school_id: string;
  created_at: string;
  updated_at: string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "staff"));

// GET /api/admin/substitutes — all requests
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { status, date } = req.query as { status?: string; date?: string };
    let sql = `SELECT sr.*, t.name AS teacher_name, s.name AS substitute_name
               FROM substitute_requests sr
               JOIN users t ON t.id = sr.teacher_id
               LEFT JOIN users s ON s.id = sr.substitute_id
               WHERE sr.school_id = ?`;
    const params: string[] = [req.user.school_id];
    if (status) {
      sql += ` AND sr.status = ?`;
      params.push(status);
    }
    if (date) {
      sql += ` AND sr.request_date = ?`;
      params.push(date);
    }
    sql += ` ORDER BY sr.request_date DESC`;
    const requests = db.prepare(sql).all(...params);
    res.json({ status: "success", data: requests });
  }),
);

// GET /api/admin/substitutes/available — staff available to sub
router.get(
  "/available",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { date } = req.query as { date?: string };
    // Fetch all staff/teachers not already assigned as sub on this date
    let sql = `SELECT id, name, email, role FROM users WHERE school_id = ? AND role IN ('teacher','staff')`;
    const params: string[] = [req.user.school_id];
    if (date) {
      sql += ` AND id NOT IN (SELECT substitute_id FROM substitute_requests WHERE request_date = ? AND school_id = ? AND substitute_id IS NOT NULL)`;
      params.push(date, req.user.school_id);
    }
    sql += ` ORDER BY name`;
    const available = db.prepare(sql).all(...params);
    res.json({ status: "success", data: available });
  }),
);

// POST /api/admin/substitutes — create substitute request
router.post(
  "/",
  validate(substituteCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { teacher_id, request_date, class_ids, reason, notes } = req.body as {
      teacher_id: string;
      request_date: string;
      class_ids: string[];
      reason?: string;
      notes?: string;
    };
    if (!teacher_id || !request_date)
      throw new AppError("teacher_id and request_date are required", 400);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO substitute_requests (id, teacher_id, request_date, class_ids_json, reason, notes, status, school_id)
       VALUES (?, ?, ?, ?, ?, ?, 'open', ?)`,
    ).run(
      id,
      teacher_id,
      request_date,
      JSON.stringify(class_ids ?? []),
      reason ?? null,
      notes ?? null,
      req.user.school_id,
    );

    const request = db
      .prepare(
        `SELECT id, teacher_id, request_date, class_ids_json, reason, notes, substitute_id, status, school_id, created_at, updated_at FROM substitute_requests WHERE id = ?`,
      )
      .get(id) as SubRequestRow;
    res.status(201).json({ status: "success", data: request });
  }),
);

// PATCH /api/admin/substitutes/:id/assign — assign a substitute
router.patch(
  "/:id/assign",
  validate(substituteAssignSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { substitute_id } = req.body as { substitute_id: string };
    if (!substitute_id) throw new AppError("substitute_id is required", 400);

    const request = db
      .prepare(
        `SELECT id FROM substitute_requests WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!request) throw new AppError("Request not found", 404);

    const substitute = db
      .prepare(`SELECT id FROM users WHERE id = ? AND school_id = ?`)
      .get(substitute_id, req.user.school_id);
    if (!substitute) throw new AppError("Substitute user not found", 404);

    db.prepare(
      `UPDATE substitute_requests SET substitute_id = ?, status = 'filled', updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ).run(substitute_id, req.params.id);
    res.json({ status: "success", data: null });
  }),
);

// PATCH /api/admin/substitutes/:id/cancel
router.patch(
  "/:id/cancel",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const request = db
      .prepare(
        `SELECT id FROM substitute_requests WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!request) throw new AppError("Request not found", 404);
    db.prepare(
      `UPDATE substitute_requests SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
