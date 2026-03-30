import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  enrollmentLeadCreateSchema,
  enrollmentLeadUpdateSchema,
} from "../../validations";

interface LeadRow {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  grade_level: string | null;
  source: string | null;
  stage: "inquiry" | "contacted" | "toured" | "applied" | "enrolled" | "lost";
  notes: string | null;
  assigned_to: string | null;
  expected_year: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "staff"));

// GET /api/admin/enrollment-funnel — all leads
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { stage, source } = req.query as { stage?: string; source?: string };
    let sql = `SELECT id, name, email, phone, grade_level, source, stage, notes, assigned_to, expected_year, school_id, created_at, updated_at FROM enrollment_leads WHERE school_id = ?`;
    const params: string[] = [req.user.school_id];
    if (stage) {
      sql += ` AND stage = ?`;
      params.push(stage);
    }
    if (source) {
      sql += ` AND source = ?`;
      params.push(source);
    }
    sql += ` ORDER BY created_at DESC`;
    const leads = db.prepare(sql).all(...params) as LeadRow[];
    res.json({ status: "success", data: leads });
  }),
);

// GET /api/admin/enrollment-funnel/stats — funnel counts per stage
router.get(
  "/stats",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const stats = db
      .prepare(
        `SELECT stage, source, COUNT(*) AS count FROM enrollment_leads WHERE school_id = ? GROUP BY stage, source`,
      )
      .all(req.user.school_id);
    const totals = db
      .prepare(
        `SELECT stage, COUNT(*) AS count FROM enrollment_leads WHERE school_id = ? GROUP BY stage`,
      )
      .all(req.user.school_id);
    res.json({
      status: "success",
      data: { by_stage_source: stats, by_stage: totals },
    });
  }),
);

// POST /api/admin/enrollment-funnel — add lead
router.post(
  "/",
  validate(enrollmentLeadCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { name, email, phone, grade_level, source, notes, expected_year } =
      req.body as {
        name: string;
        email?: string;
        phone?: string;
        grade_level?: string;
        source?: string;
        notes?: string;
        expected_year?: string;
      };
    if (!name) throw new AppError("name is required", 400);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO enrollment_leads (id, name, email, phone, grade_level, source, stage, notes, expected_year, school_id)
       VALUES (?, ?, ?, ?, ?, ?, 'inquiry', ?, ?, ?)`,
    ).run(
      id,
      name,
      email ?? null,
      phone ?? null,
      grade_level ?? null,
      source ?? null,
      notes ?? null,
      expected_year ?? null,
      req.user.school_id,
    );

    const lead = db
      .prepare(
        `SELECT id, name, email, phone, grade_level, source, stage, notes, assigned_to, expected_year, school_id, created_at, updated_at FROM enrollment_leads WHERE id = ?`,
      )
      .get(id) as LeadRow;
    res.status(201).json({ status: "success", data: lead });
  }),
);

// PUT /api/admin/enrollment-funnel/:id
router.put(
  "/:id",
  validate(enrollmentLeadUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        `SELECT id, name, email, phone, grade_level, source, stage, notes, assigned_to, expected_year, school_id, created_at, updated_at FROM enrollment_leads WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as LeadRow | undefined;
    if (!existing) throw new AppError("Lead not found", 404);

    const {
      name,
      email,
      phone,
      grade_level,
      source,
      stage,
      notes,
      assigned_to,
      expected_year,
    } = req.body as {
      name?: string;
      email?: string;
      phone?: string;
      grade_level?: string;
      source?: string;
      stage?: string;
      notes?: string;
      assigned_to?: string;
      expected_year?: string;
    };
    db.prepare(
      `UPDATE enrollment_leads SET name = ?, email = ?, phone = ?, grade_level = ?, source = ?, stage = ?, notes = ?, assigned_to = ?, expected_year = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ).run(
      name ?? existing.name,
      email ?? existing.email,
      phone ?? existing.phone,
      grade_level ?? existing.grade_level,
      source ?? existing.source,
      stage ?? existing.stage,
      notes ?? existing.notes,
      assigned_to ?? existing.assigned_to,
      expected_year ?? existing.expected_year,
      req.params.id,
    );
    res.json({ status: "success", data: null });
  }),
);

// DELETE /api/admin/enrollment-funnel/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(`SELECT id FROM enrollment_leads WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!existing) throw new AppError("Lead not found", 404);
    db.prepare(`DELETE FROM enrollment_leads WHERE id = ?`).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
