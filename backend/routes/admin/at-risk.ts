import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { atRiskCreateSchema, atRiskUpdateSchema } from "../../validations";

interface AtRiskFlagRow {
  id: string;
  student_id: string;
  risk_level: "low" | "medium" | "high" | "critical";
  factors_json: string;
  triggered_at: string;
  resolved_at: string | null;
  status: "open" | "resolved" | "dismissed";
  notes: string | null;
  school_id: string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "staff"));

// GET /api/admin/at-risk — all at-risk flags with student info
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { status, risk_level } = req.query as {
      status?: string;
      risk_level?: string;
    };
    let sql = `SELECT f.*, s.name AS student_name, s.grade, s.id AS student_number
               FROM at_risk_flags f JOIN students s ON s.id = f.student_id
               WHERE f.school_id = ?`;
    const params: string[] = [req.user.school_id];
    if (status) {
      sql += ` AND f.status = ?`;
      params.push(status);
    }
    if (risk_level) {
      sql += ` AND f.risk_level = ?`;
      params.push(risk_level);
    }
    sql += ` ORDER BY CASE f.risk_level WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END, f.triggered_at DESC`;
    const flags = db.prepare(sql).all(...params);
    res.json({ status: "success", data: flags });
  }),
);

// GET /api/admin/at-risk/stats
router.get(
  "/stats",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const stats = db
      .prepare(
        `SELECT risk_level, status, COUNT(*) AS count
         FROM at_risk_flags WHERE school_id = ? GROUP BY risk_level, status`,
      )
      .all(req.user.school_id);
    res.json({ status: "success", data: stats });
  }),
);

// GET /api/admin/at-risk/student/:studentId
router.get(
  "/student/:studentId",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const flags = db
      .prepare(
        `SELECT id, student_id, risk_level, factors_json, triggered_at, resolved_at, status, notes, school_id FROM at_risk_flags WHERE student_id = ? AND school_id = ? ORDER BY triggered_at DESC`,
      )
      .all(req.params.studentId, req.user.school_id) as AtRiskFlagRow[];

    // Also get latest attendance, grades summary for context
    const attendanceStats = db
      .prepare(
        `SELECT status, COUNT(*) AS count FROM attendance WHERE student_id = ? AND school_id = ? GROUP BY status`,
      )
      .all(req.params.studentId, req.user.school_id);

    const gradeAvg = db
      .prepare(
        `SELECT AVG(score) AS avg_score FROM grades WHERE student_id = ? AND school_id = ?`,
      )
      .get(req.params.studentId, req.user.school_id) as {
      avg_score: number | null;
    };

    res.json({
      status: "success",
      data: {
        flags,
        attendance_stats: attendanceStats,
        grade_average: gradeAvg?.avg_score ?? null,
      },
    });
  }),
);

// POST /api/admin/at-risk — manually flag a student
router.post(
  "/",
  validate(atRiskCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { student_id, risk_level, factors, notes } = req.body as {
      student_id: string;
      risk_level: string;
      factors?: string[];
      notes?: string;
    };
    if (!student_id || !risk_level)
      throw new AppError("student_id and risk_level are required", 400);
    const validLevels = ["low", "medium", "high", "critical"];
    if (!validLevels.includes(risk_level))
      throw new AppError("Invalid risk_level", 400);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO at_risk_flags (id, student_id, risk_level, factors_json, status, notes, school_id)
       VALUES (?, ?, ?, ?, 'open', ?, ?)`,
    ).run(
      id,
      student_id,
      risk_level,
      JSON.stringify(factors ?? []),
      notes ?? null,
      req.user.school_id,
    );

    const flag = db
      .prepare(
        `SELECT id, student_id, risk_level, factors_json, triggered_at, resolved_at, status, notes, school_id FROM at_risk_flags WHERE id = ?`,
      )
      .get(id) as AtRiskFlagRow;
    res.status(201).json({ status: "success", data: flag });
  }),
);

// PATCH /api/admin/at-risk/:id — update status/notes
router.patch(
  "/:id",
  validate(atRiskUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        `SELECT id, student_id, risk_level, factors_json, triggered_at, resolved_at, status, notes, school_id FROM at_risk_flags WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as AtRiskFlagRow | undefined;
    if (!existing) throw new AppError("Flag not found", 404);

    const { status, notes, risk_level } = req.body as {
      status?: string;
      notes?: string;
      risk_level?: string;
    };
    const resolved_at =
      status === "resolved" ? new Date().toISOString() : existing.resolved_at;

    db.prepare(
      `UPDATE at_risk_flags SET status = ?, notes = ?, risk_level = ?, resolved_at = ? WHERE id = ?`,
    ).run(
      status ?? existing.status,
      notes ?? existing.notes,
      risk_level ?? existing.risk_level,
      resolved_at,
      req.params.id,
    );
    res.json({ status: "success", data: null });
  }),
);

export default router;
