import { type Response, Router } from "express";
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
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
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
  if (value === undefined) return;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nextNullableText(value: string | undefined, fallback: string | null) {
  if (value === undefined) return fallback;
  return normalizeNullableText(value);
}

async function assertStudentBelongsToSchool(studentId: string, schoolId: string) {
  const student = await qGet<{ id: string }>(
    "SELECT id FROM students WHERE id = ? AND school_id = ?",
    [studentId, schoolId],
  );
  if (!student) {
    throw new AppError("Student not found", 404);
  }
}

function getIepRecordById(id: string, schoolId: string) {
  return qGet<AdminIepRecord>(
    `SELECT ${IEP_WITH_STUDENT_COLUMNS}
     FROM iep_records i
     INNER JOIN students s
       ON s.id = i.student_id
      AND s.school_id = i.school_id
     WHERE i.id = ? AND i.school_id = ?`,
    [id, schoolId],
  );
}

router.get(
  "/",
  validate(iepListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const status =
      typeof req.query.status === "string" ? (req.query.status as AdminIepStatus) : undefined;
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
    const records = await qAll<AdminIepRecord>(sql, params);
    res.json({ status: "success", data: records });
  }),
);

router.get(
  "/student/:studentId",
  validate(iepStudentSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    await assertStudentBelongsToSchool(req.params.studentId, schoolId);
    const records = await qAll<AdminIepRecordBase>(
      `SELECT ${IEP_COLUMNS}
       FROM iep_records
       WHERE student_id = ? AND school_id = ?
       ORDER BY start_date DESC`,
      [req.params.studentId, schoolId],
    );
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

    await assertStudentBelongsToSchool(student_id, schoolId);

    const id = uuidv4();
    await qRun(
      `INSERT INTO iep_records (
         id, student_id, program_type, start_date, review_date, goals_json,
         accommodations_json, case_manager, status, school_id, notes
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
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
      ],
    );

    const record = await getIepRecordById(id, schoolId);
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
    const existing = await qGet<AdminIepRecordBase>(
      `SELECT ${IEP_COLUMNS}
       FROM iep_records
       WHERE id = ? AND school_id = ?`,
      [req.params.id, schoolId],
    );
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

    await qRun(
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
      [
        program_type ?? existing.program_type,
        start_date ?? existing.start_date,
        nextNullableText(review_date, existing.review_date),
        goals !== undefined ? JSON.stringify(goals) : existing.goals_json,
        accommodations !== undefined
          ? JSON.stringify(accommodations)
          : existing.accommodations_json,
        nextNullableText(case_manager, existing.case_manager),
        status ?? existing.status,
        compliance_flag !== undefined ? (compliance_flag ? 1 : 0) : existing.compliance_flag,
        nextNullableText(notes, existing.notes),
        req.params.id,
        schoolId,
      ],
    );

    const record = await getIepRecordById(req.params.id, schoolId);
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
    const existing = await qGet<AdminStudentSupportDeleteResult>(
      "SELECT id, student_id FROM iep_records WHERE id = ? AND school_id = ?",
      [req.params.id, schoolId],
    );
    if (!existing) throw new AppError("IEP record not found", 404);

    await qRun("DELETE FROM iep_records WHERE id = ? AND school_id = ?", [req.params.id, schoolId]);
    res.json({ status: "success", data: existing });
  }),
);

export default router;
