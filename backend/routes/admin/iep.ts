import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { iepCreateSchema, iepUpdateSchema } from "../../validations";

interface IepRow {
  id: string;
  student_id: string;
  program_type: "IEP" | "504" | "ELL" | "Gifted" | "RTI" | "Other";
  start_date: string;
  review_date: string | null;
  goals_json: string;
  accommodations_json: string;
  case_manager: string | null;
  status: "active" | "completed" | "expired";
  compliance_flag: number;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "staff"));

// GET /api/admin/iep
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { status, program_type } = req.query as {
      status?: string;
      program_type?: string;
    };
    let sql = `SELECT i.*, s.name AS student_name, s.grade, s.id AS student_number
               FROM iep_records i JOIN students s ON s.id = i.student_id
               WHERE i.school_id = ?`;
    const params: string[] = [req.user.school_id];
    if (status) {
      sql += ` AND i.status = ?`;
      params.push(status);
    }
    if (program_type) {
      sql += ` AND i.program_type = ?`;
      params.push(program_type);
    }
    sql += ` ORDER BY s.name`;
    const records = db.prepare(sql).all(...params);
    res.json({ status: "success", data: records });
  }),
);

// GET /api/admin/iep/student/:studentId
router.get(
  "/student/:studentId",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const records = db
      .prepare(
        `SELECT id, student_id, program_type, start_date, review_date, goals_json, accommodations_json, case_manager, status, compliance_flag, notes, school_id, created_at, updated_at FROM iep_records WHERE student_id = ? AND school_id = ? ORDER BY start_date DESC`,
      )
      .all(req.params.studentId, req.user.school_id) as IepRow[];
    res.json({ status: "success", data: records });
  }),
);

// POST /api/admin/iep
router.post(
  "/",
  validate(iepCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      student_id,
      program_type,
      start_date,
      review_date,
      goals,
      accommodations,
      case_manager,
      notes,
    } = req.body as {
      student_id: string;
      program_type: string;
      start_date: string;
      review_date?: string;
      goals?: unknown[];
      accommodations?: unknown[];
      case_manager?: string;
      notes?: string;
    };
    if (!student_id || !program_type || !start_date)
      throw new AppError(
        "student_id, program_type, start_date are required",
        400,
      );
    const validTypes = ["IEP", "504", "ELL", "Gifted", "RTI", "Other"];
    if (!validTypes.includes(program_type))
      throw new AppError("Invalid program_type", 400);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO iep_records (id, student_id, program_type, start_date, review_date, goals_json, accommodations_json, case_manager, status, school_id, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
    ).run(
      id,
      student_id,
      program_type,
      start_date,
      review_date ?? null,
      JSON.stringify(goals ?? []),
      JSON.stringify(accommodations ?? []),
      case_manager ?? null,
      req.user.school_id,
      notes ?? null,
    );

    const record = db
      .prepare(
        `SELECT id, student_id, program_type, start_date, review_date, goals_json, accommodations_json, case_manager, status, compliance_flag, notes, school_id, created_at, updated_at FROM iep_records WHERE id = ?`,
      )
      .get(id) as IepRow;
    res.status(201).json({ status: "success", data: record });
  }),
);

// PUT /api/admin/iep/:id
router.put(
  "/:id",
  validate(iepUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        `SELECT id, student_id, program_type, start_date, review_date, goals_json, accommodations_json, case_manager, status, compliance_flag, notes, school_id, created_at, updated_at FROM iep_records WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as IepRow | undefined;
    if (!existing) throw new AppError("IEP record not found", 404);

    const {
      program_type,
      start_date,
      review_date,
      goals,
      accommodations,
      case_manager,
      status,
      compliance_flag,
      notes,
    } = req.body as {
      program_type?: string;
      start_date?: string;
      review_date?: string;
      goals?: unknown[];
      accommodations?: unknown[];
      case_manager?: string;
      status?: string;
      compliance_flag?: boolean;
      notes?: string;
    };

    db.prepare(
      `UPDATE iep_records SET program_type = ?, start_date = ?, review_date = ?, goals_json = ?, accommodations_json = ?, case_manager = ?, status = ?, compliance_flag = ?, notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ).run(
      program_type ?? existing.program_type,
      start_date ?? existing.start_date,
      review_date ?? existing.review_date,
      goals !== undefined ? JSON.stringify(goals) : existing.goals_json,
      accommodations !== undefined
        ? JSON.stringify(accommodations)
        : existing.accommodations_json,
      case_manager ?? existing.case_manager,
      status ?? existing.status,
      compliance_flag !== undefined
        ? compliance_flag
          ? 1
          : 0
        : existing.compliance_flag,
      notes ?? existing.notes,
      req.params.id,
    );
    res.json({ status: "success", data: null });
  }),
);

// DELETE /api/admin/iep/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(`SELECT id FROM iep_records WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!existing) throw new AppError("IEP record not found", 404);
    db.prepare(`DELETE FROM iep_records WHERE id = ?`).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
