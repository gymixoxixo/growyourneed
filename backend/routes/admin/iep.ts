import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminIepProgramType,
  AdminIepRecord,
  AdminIepRecordBase,
  AdminIepRecordCreatePayload,
  AdminIepRecordUpdatePayload,
  AdminIepStatus,
  AdminStudentSupportDeleteResult,
} from "../../../shared/admin-student-support";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  iepCreateSchema,
  iepDeleteSchema,
  iepListSchema,
  iepStudentSchema,
  iepUpdateSchema,
} from "../../validations";

const IEP_COLUMNS = `
  id, student_id, program_type, start_date, review_date, goals_json,
  accommodations_json, case_manager, status, compliance_flag, notes,
  school_id, created_at, updated_at
`;

const IEP_WITH_STUDENT_COLUMNS = `
  i.id, i.student_id, i.program_type, i.start_date, i.review_date,
  i.goals_json, i.accommodations_json, i.case_manager, i.status,
  i.compliance_flag, i.notes, i.school_id, i.created_at, i.updated_at,
  s.name AS student_name, s.id AS student_number, s.grade
`;

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function normalizeNullableText(value: string | undefined) {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nextNullableText(value: string | undefined, fallback: string | null) {
  if (value === undefined) return fallback;
  return normalizeNullableText(value);
}

function assertStudentBelongsToSchool(studentId: string, schoolId: string) {
  const student = db
    .prepare("SELECT id FROM students WHERE id = ? AND school_id = ?")
    .get(studentId, schoolId) as { id: string } | undefined;
  if (!student) {
    throw new AppError("Student not found", 404);
  }
}

function getIepRecordById(id: string, schoolId: string) {
  return db
    .prepare(
      `SELECT ${IEP_WITH_STUDENT_COLUMNS}
       FROM iep_records i
       INNER JOIN students s
         ON s.id = i.student_id
        AND s.school_id = i.school_id
       WHERE i.id = ? AND i.school_id = ?`,
    )
    .get(id, schoolId) as AdminIepRecord | undefined;
}

router.get(
  "/",
  validate(iepListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const status =
      typeof req.query.status === "string"
        ? (req.query.status as AdminIepStatus)
        : undefined;
    const programType =
      typeof req.query.program_type === "string"
        ? (req.query.program_type as AdminIepProgramType)
        : undefined;

    let sql = `SELECT ${IEP_WITH_STUDENT_COLUMNS}
               FROM iep_records i
               INNER JOIN students s
                 ON s.id = i.student_id
                AND s.school_id = i.school_id
               WHERE i.school_id = ?`;
    const params: string[] = [schoolId];
    if (status) {
      sql += " AND i.status = ?";
      params.push(status);
    }
    if (programType) {
      sql += " AND i.program_type = ?";
      params.push(programType);
    }
    sql += " ORDER BY s.name ASC, i.start_date DESC";
    const records = db.prepare(sql).all(...params) as AdminIepRecord[];
    res.json({ status: "success", data: records });
  }),
);

router.get(
  "/student/:studentId",
  validate(iepStudentSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    assertStudentBelongsToSchool(req.params.studentId, schoolId);
    const records = db
      .prepare(
        `SELECT ${IEP_COLUMNS}
         FROM iep_records
         WHERE student_id = ? AND school_id = ?
         ORDER BY start_date DESC`,
      )
      .all(req.params.studentId, schoolId) as AdminIepRecordBase[];
    res.json({ status: "success", data: records });
  }),
);

router.post(
  "/",
  validate(iepCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const {
      student_id,
      program_type,
      start_date,
      review_date,
      goals,
      accommodations,
      case_manager,
      status,
      notes,
    } = req.body as AdminIepRecordCreatePayload;

    assertStudentBelongsToSchool(student_id, schoolId);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO iep_records (
         id, student_id, program_type, start_date, review_date, goals_json,
         accommodations_json, case_manager, status, school_id, notes
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      student_id,
      program_type,
      start_date,
      normalizeNullableText(review_date) ?? null,
      JSON.stringify(goals ?? []),
      JSON.stringify(accommodations ?? []),
      normalizeNullableText(case_manager) ?? null,
      status ?? "active",
      schoolId,
      normalizeNullableText(notes) ?? null,
    );

    const record = getIepRecordById(id, schoolId);
    if (!record) {
      throw new AppError("IEP record could not be loaded after create", 500);
    }
    res.status(201).json({ status: "success", data: record });
  }),
);

router.put(
  "/:id",
  validate(iepUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = db
      .prepare(
        `SELECT ${IEP_COLUMNS}
         FROM iep_records
         WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, schoolId) as AdminIepRecordBase | undefined;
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
    } = req.body as Omit<AdminIepRecordUpdatePayload, "id">;

    db.prepare(
      `UPDATE iep_records SET
        program_type = ?,
        start_date = ?,
        review_date = ?,
        goals_json = ?,
        accommodations_json = ?,
        case_manager = ?,
        status = ?,
        compliance_flag = ?,
        notes = ?,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      program_type ?? existing.program_type,
      start_date ?? existing.start_date,
      nextNullableText(review_date, existing.review_date),
      goals !== undefined ? JSON.stringify(goals) : existing.goals_json,
      accommodations !== undefined
        ? JSON.stringify(accommodations)
        : existing.accommodations_json,
      nextNullableText(case_manager, existing.case_manager),
      status ?? existing.status,
      compliance_flag !== undefined
        ? compliance_flag
          ? 1
          : 0
        : existing.compliance_flag,
      nextNullableText(notes, existing.notes),
      req.params.id,
      schoolId,
    );

    const record = getIepRecordById(req.params.id, schoolId);
    if (!record) {
      throw new AppError("IEP record could not be loaded after update", 500);
    }
    res.json({ status: "success", data: record });
  }),
);

router.delete(
  "/:id",
  validate(iepDeleteSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = db
      .prepare(
        "SELECT id, student_id FROM iep_records WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, schoolId) as
      | AdminStudentSupportDeleteResult
      | undefined;
    if (!existing) throw new AppError("IEP record not found", 404);

    db.prepare("DELETE FROM iep_records WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );
    res.json({ status: "success", data: existing });
  }),
);

export default router;
