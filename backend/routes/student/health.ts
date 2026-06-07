import { Response, Router } from "express";
import type {
  StudentHealthRecord,
  StudentHealthResponse,
} from "../../../shared/student-health";
import {
  hasImmunizationRecord,
  parseImmunizationEntries,
} from "../../../shared/immunizations";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { catchAsync } from "../../utils/error-handler";
import {
  getActiveStudentIdentity,
  requireStudentSchoolId,
} from "../../utils/student-identity";
import { studentHealthQuerySchema } from "../../validations";

interface StudentHealthRow {
  id: string;
  student_id: string;
  student_name: string | null;
  allergies: string | null;
  medications: string | null;
  conditions: string | null;
  immunizations_json: string | null;
  emergency_contact: string | null;
  insurance_provider: string | null;
  insurance_number: string | null;
  blood_type: string | null;
  last_clinic_visit: string | null;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

function serializeHealthRecord(row: StudentHealthRow): StudentHealthRecord {
  return {
    id: row.id,
    student_id: row.student_id,
    student_name: row.student_name,
    allergies: row.allergies,
    medications: row.medications,
    conditions: row.conditions,
    immunizations_json: row.immunizations_json,
    immunizations: parseImmunizationEntries(row.immunizations_json),
    has_immunization_record: hasImmunizationRecord(row.immunizations_json),
    emergency_contact: row.emergency_contact,
    insurance_provider: row.insurance_provider,
    insurance_number: row.insurance_number,
    blood_type: row.blood_type,
    last_clinic_visit: row.last_clinic_visit,
    notes: row.notes,
    school_id: row.school_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

router.get(
  "/",
  validate(studentHealthQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentHealthResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = getActiveStudentIdentity(req);

    if (!student) {
      const response: StudentHealthResponse = {
        status: "success",
        data: null,
      };
      res.json(response);
      return;
    }

    const row = db
      .prepare(
        `SELECT m.id, m.student_id, s.name AS student_name, m.allergies,
                m.medications, m.conditions, m.immunizations_json,
                m.emergency_contact, m.insurance_provider, m.insurance_number,
                m.blood_type, m.last_clinic_visit, m.notes, m.school_id,
                m.created_at, m.updated_at
         FROM medical_records m
         INNER JOIN students s
           ON s.id = m.student_id
          AND s.school_id = m.school_id
         WHERE m.student_id = ?
           AND m.school_id = ?
         LIMIT 1`,
      )
      .get(student.id, schoolId) as StudentHealthRow | undefined;
    const response: StudentHealthResponse = {
      status: "success",
      data: row ? serializeHealthRecord(row) : null,
    };

    res.json(response);
  }),
);

export default router;
