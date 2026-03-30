import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  professionalDevCreateSchema,
  professionalDevUpdateSchema,
} from "../../validations";

interface PdRow {
  id: string;
  teacher_id: string;
  title: string;
  pd_type:
    | "workshop"
    | "course"
    | "conference"
    | "coaching"
    | "certification"
    | "other";
  provider: string | null;
  hours: number;
  completed_date: string | null;
  certificate_url: string | null;
  status: "planned" | "in-progress" | "completed";
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "staff"));

// GET /api/admin/professional-dev
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { teacher_id, status, pd_type } = req.query as {
      teacher_id?: string;
      status?: string;
      pd_type?: string;
    };
    let sql = `SELECT p.*, u.name AS teacher_name FROM professional_development p
               JOIN users u ON u.id = p.teacher_id WHERE p.school_id = ?`;
    const params: string[] = [req.user.school_id];
    if (teacher_id) {
      sql += ` AND p.teacher_id = ?`;
      params.push(teacher_id);
    }
    if (status) {
      sql += ` AND p.status = ?`;
      params.push(status);
    }
    if (pd_type) {
      sql += ` AND p.pd_type = ?`;
      params.push(pd_type);
    }
    sql += ` ORDER BY p.created_at DESC`;
    const records = db.prepare(sql).all(...params);
    res.json({ status: "success", data: records });
  }),
);

// GET /api/admin/professional-dev/summary — hours per teacher
router.get(
  "/summary",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const summary = db
      .prepare(
        `SELECT p.teacher_id, u.name AS teacher_name,
                SUM(CASE WHEN p.status = 'completed' THEN p.hours ELSE 0 END) AS completed_hours,
                COUNT(*) AS total_activities
         FROM professional_development p JOIN users u ON u.id = p.teacher_id
         WHERE p.school_id = ? GROUP BY p.teacher_id ORDER BY completed_hours DESC`,
      )
      .all(req.user.school_id);
    res.json({ status: "success", data: summary });
  }),
);

// POST /api/admin/professional-dev
router.post(
  "/",
  validate(professionalDevCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      teacher_id,
      title,
      pd_type,
      provider,
      hours,
      completed_date,
      certificate_url,
      status,
      notes,
    } = req.body as {
      teacher_id: string;
      title: string;
      pd_type: string;
      provider?: string;
      hours?: number;
      completed_date?: string;
      certificate_url?: string;
      status?: string;
      notes?: string;
    };
    if (!teacher_id || !title || !pd_type)
      throw new AppError("teacher_id, title, pd_type are required", 400);
    const validTypes = [
      "workshop",
      "course",
      "conference",
      "coaching",
      "certification",
      "other",
    ];
    if (!validTypes.includes(pd_type))
      throw new AppError("Invalid pd_type", 400);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO professional_development (id, teacher_id, title, pd_type, provider, hours, completed_date, certificate_url, status, notes, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      teacher_id,
      title,
      pd_type,
      provider ?? null,
      hours ?? 0,
      completed_date ?? null,
      certificate_url ?? null,
      status ?? "planned",
      notes ?? null,
      req.user.school_id,
    );

    const record = db
      .prepare(
        `SELECT id, teacher_id, title, pd_type, provider, hours, completed_date, certificate_url, status, notes, school_id, created_at, updated_at FROM professional_development WHERE id = ?`,
      )
      .get(id) as PdRow;
    res.status(201).json({ status: "success", data: record });
  }),
);

// PUT /api/admin/professional-dev/:id
router.put(
  "/:id",
  validate(professionalDevUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        `SELECT id, teacher_id, title, pd_type, provider, hours, completed_date, certificate_url, status, notes, school_id, created_at, updated_at FROM professional_development WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as PdRow | undefined;
    if (!existing) throw new AppError("PD record not found", 404);
    const {
      title,
      pd_type,
      provider,
      hours,
      completed_date,
      certificate_url,
      status,
      notes,
    } = req.body as {
      title?: string;
      pd_type?: string;
      provider?: string;
      hours?: number;
      completed_date?: string;
      certificate_url?: string;
      status?: string;
      notes?: string;
    };
    db.prepare(
      `UPDATE professional_development SET title = ?, pd_type = ?, provider = ?, hours = ?, completed_date = ?, certificate_url = ?, status = ?, notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ).run(
      title ?? existing.title,
      pd_type ?? existing.pd_type,
      provider ?? existing.provider,
      hours ?? existing.hours,
      completed_date ?? existing.completed_date,
      certificate_url ?? existing.certificate_url,
      status ?? existing.status,
      notes ?? existing.notes,
      req.params.id,
    );
    res.json({ status: "success", data: null });
  }),
);

// DELETE /api/admin/professional-dev/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        `SELECT id FROM professional_development WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!existing) throw new AppError("PD record not found", 404);
    db.prepare(`DELETE FROM professional_development WHERE id = ?`).run(
      req.params.id,
    );
    res.json({ status: "success", data: null });
  }),
);

export default router;
