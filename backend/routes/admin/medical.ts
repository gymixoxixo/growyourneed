import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminMedicalRecord,
  AdminMedicalRecordBase,
  AdminMedicalRecordCreatePayload,
  AdminMedicalRecordPayload,
  AdminStudentSupportDeleteResult,
} from "../../../shared/admin-student-support";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { emitMedicalRecordUpdated } from "../../socket";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  medicalCreateSchema,
  medicalDeleteSchema,
  medicalListSchema,
  medicalStudentSchema,
  medicalUpdateSchema,
} from "../../validations";

const MEDICAL_COLUMNS = `
  id, student_id, allergies, medications, conditions, immunizations_json,
  emergency_contact, insurance_provider, insurance_number, blood_type,
  last_clinic_visit, notes, school_id, created_at, updated_at
`;

const MEDICAL_WITH_STUDENT_COLUMNS = `
  m.id, m.student_id, m.allergies, m.medications, m.conditions,
  m.immunizations_json, m.emergency_contact, m.insurance_provider,
  m.insurance_number, m.blood_type, m.last_clinic_visit, m.notes,
  m.school_id, m.created_at, m.updated_at, s.name AS student_name,
  s.id AS student_number, s.grade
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

function normalizeImmunizationsJson(value: string | undefined) {
  if (value === undefined) return;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : "[]";
}

function nextNullableText(value: string | undefined, fallback: string | null) {
  if (value === undefined) return fallback;
  return normalizeNullableText(value);
}

function nextImmunizationsJson(value: string | undefined, fallback: string) {
  if (value === undefined) return fallback;
  return normalizeImmunizationsJson(value) ?? "[]";
}

function buildMedicalInsertParams(
  id: string,
  schoolId: string,
  payload: AdminMedicalRecordCreatePayload,
): (string | null)[] {
  return [
    id,
    payload.student_id,
    normalizeNullableText(payload.allergies) ?? null,
    normalizeNullableText(payload.medications) ?? null,
    normalizeNullableText(payload.conditions) ?? null,
    normalizeImmunizationsJson(payload.immunizations_json) ?? "[]",
    normalizeNullableText(payload.emergency_contact) ?? null,
    normalizeNullableText(payload.insurance_provider) ?? null,
    normalizeNullableText(payload.insurance_number) ?? null,
    normalizeNullableText(payload.blood_type) ?? null,
    normalizeNullableText(payload.last_clinic_visit) ?? null,
    normalizeNullableText(payload.notes) ?? null,
    schoolId,
  ];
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

function getMedicalRecordById(id: string, schoolId: string) {
  return qGet<AdminMedicalRecord>(
    `SELECT ${MEDICAL_WITH_STUDENT_COLUMNS}
     FROM medical_records m
     INNER JOIN students s
       ON s.id = m.student_id
      AND s.school_id = m.school_id
     WHERE m.id = ? AND m.school_id = ?`,
    [id, schoolId],
  );
}

router.get(
  "/",
  validate(medicalListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const search = typeof req.query.search === "string" ? req.query.search : "";
    let sql = `SELECT ${MEDICAL_WITH_STUDENT_COLUMNS}
               FROM medical_records m
               INNER JOIN students s
                 ON s.id = m.student_id
                AND s.school_id = m.school_id
               WHERE m.school_id = ?`;
    const params: string[] = [schoolId];
    const normalizedSearch = search.trim();
    if (normalizedSearch) {
      sql += ` AND (
        s.name LIKE ?
        OR s.id LIKE ?
        OR COALESCE(s.grade, '') LIKE ?
      )`;
      const searchPattern = `%${normalizedSearch}%`;
      params.push(searchPattern, searchPattern, searchPattern);
    }
    sql += " ORDER BY s.name ASC";
    const records = await qAll<AdminMedicalRecord>(sql, params);
    res.json({ status: "success", data: records });
  }),
);

router.get(
  "/student/:studentId",
  validate(medicalStudentSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    await assertStudentBelongsToSchool(req.params.studentId, schoolId);
    const record = await qGet<AdminMedicalRecordBase>(
      `SELECT ${MEDICAL_COLUMNS}
       FROM medical_records
       WHERE student_id = ? AND school_id = ?`,
      [req.params.studentId, schoolId],
    );
    res.json({ status: "success", data: record ?? null });
  }),
);

router.post(
  "/",
  validate(medicalCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const payload = req.body as AdminMedicalRecordCreatePayload;

    await assertStudentBelongsToSchool(payload.student_id, schoolId);

    const existing = await qGet<{ id: string }>(
      "SELECT id FROM medical_records WHERE student_id = ? AND school_id = ?",
      [payload.student_id, schoolId],
    );
    if (existing) {
      throw new AppError("Medical record already exists for this student. Use PUT to update.", 409);
    }

    const id = uuidv4();
    await qRun(
      `INSERT INTO medical_records (
         id, student_id, allergies, medications, conditions, immunizations_json,
         emergency_contact, insurance_provider, insurance_number, blood_type,
         last_clinic_visit, notes, school_id
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      buildMedicalInsertParams(id, schoolId, payload),
    );

    const record = await getMedicalRecordById(id, schoolId);
    if (!record) {
      throw new AppError("Medical record could not be loaded after create", 500);
    }

    emitMedicalRecordUpdated(schoolId, {
      school_id: schoolId,
      record_id: id,
      student_id: payload.student_id,
      action: "created",
      last_clinic_visit: record.last_clinic_visit,
      updated_at: record.updated_at,
    });
    res.status(201).json({ status: "success", data: record });
  }),
);

router.put(
  "/:id",
  validate(medicalUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await qGet<AdminMedicalRecordBase>(
      `SELECT ${MEDICAL_COLUMNS}
       FROM medical_records
       WHERE id = ? AND school_id = ?`,
      [req.params.id, schoolId],
    );
    if (!existing) throw new AppError("Medical record not found", 404);

    const {
      allergies,
      medications,
      conditions,
      immunizations_json,
      emergency_contact,
      insurance_provider,
      insurance_number,
      blood_type,
      last_clinic_visit,
      notes,
    } = req.body as AdminMedicalRecordPayload;

    await qRun(
      `UPDATE medical_records SET
        allergies = ?,
        medications = ?,
        conditions = ?,
        immunizations_json = ?,
        emergency_contact = ?,
        insurance_provider = ?,
        insurance_number = ?,
        blood_type = ?,
        last_clinic_visit = ?,
        notes = ?,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        nextNullableText(allergies, existing.allergies),
        nextNullableText(medications, existing.medications),
        nextNullableText(conditions, existing.conditions),
        nextImmunizationsJson(immunizations_json, existing.immunizations_json),
        nextNullableText(emergency_contact, existing.emergency_contact),
        nextNullableText(insurance_provider, existing.insurance_provider),
        nextNullableText(insurance_number, existing.insurance_number),
        nextNullableText(blood_type, existing.blood_type),
        nextNullableText(last_clinic_visit, existing.last_clinic_visit),
        nextNullableText(notes, existing.notes),
        req.params.id,
        schoolId,
      ],
    );

    const record = await getMedicalRecordById(req.params.id, schoolId);
    if (!record) {
      throw new AppError("Medical record could not be loaded after update", 500);
    }

    emitMedicalRecordUpdated(schoolId, {
      school_id: schoolId,
      record_id: req.params.id,
      student_id: existing.student_id,
      action: "updated",
      last_clinic_visit: record.last_clinic_visit,
      updated_at: record.updated_at,
    });
    res.json({ status: "success", data: record });
  }),
);

router.delete(
  "/:id",
  validate(medicalDeleteSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await qGet<{
      id: string;
      student_id: string;
      last_clinic_visit: string | null;
      updated_at: string;
    }>(
      `SELECT id, student_id, last_clinic_visit, updated_at
       FROM medical_records
       WHERE id = ? AND school_id = ?`,
      [req.params.id, schoolId],
    );
    if (!existing) throw new AppError("Medical record not found", 404);

    await qRun("DELETE FROM medical_records WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    emitMedicalRecordUpdated(schoolId, {
      school_id: schoolId,
      record_id: existing.id,
      student_id: existing.student_id,
      action: "deleted",
      last_clinic_visit: existing.last_clinic_visit,
      updated_at: new Date().toISOString(),
    });
    const result: AdminStudentSupportDeleteResult = {
      id: existing.id,
      student_id: existing.student_id,
    };
    res.json({ status: "success", data: result });
  }),
);

export default router;
