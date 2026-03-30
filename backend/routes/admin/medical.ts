import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { medicalCreateSchema, medicalUpdateSchema } from "../../validations";

interface MedicalRecordRow {
  id: string;
  student_id: string;
  allergies: string | null;
  medications: string | null;
  conditions: string | null;
  immunizations_json: string;
  emergency_contact: string | null;
  insurance_provider: string | null;
  insurance_number: string | null;
  blood_type: string | null;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "staff"));

// GET /api/admin/medical — all medical records with student info
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { search } = req.query as { search?: string };
    let sql = `SELECT m.*, s.name AS student_name, s.id AS student_number, s.grade
               FROM medical_records m
               JOIN students s ON s.id = m.student_id
               WHERE m.school_id = ?`;
    const params: string[] = [req.user.school_id];
    if (search) {
      sql += ` AND s.name LIKE ?`;
      params.push(`%${search}%`);
    }
    sql += ` ORDER BY s.name`;
    const records = db.prepare(sql).all(...params) as (MedicalRecordRow & {
      student_name: string;
      student_number: string;
      grade: string;
    })[];
    res.json({ status: "success", data: records });
  }),
);

// GET /api/admin/medical/student/:studentId
router.get(
  "/student/:studentId",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const record = db
      .prepare(
        `SELECT id, student_id, allergies, medications, conditions, immunizations_json, emergency_contact, insurance_provider, insurance_number, blood_type, notes, school_id, created_at, updated_at FROM medical_records WHERE student_id = ? AND school_id = ?`,
      )
      .get(req.params.studentId, req.user.school_id) as
      | MedicalRecordRow
      | undefined;
    res.json({ status: "success", data: record ?? null });
  }),
);

// POST /api/admin/medical
router.post(
  "/",
  validate(medicalCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      student_id,
      allergies,
      medications,
      conditions,
      immunizations_json,
      emergency_contact,
      insurance_provider,
      insurance_number,
      blood_type,
      notes,
    } = req.body as {
      student_id: string;
      allergies?: string;
      medications?: string;
      conditions?: string;
      immunizations_json?: string;
      emergency_contact?: string;
      insurance_provider?: string;
      insurance_number?: string;
      blood_type?: string;
      notes?: string;
    };
    if (!student_id) throw new AppError("student_id is required", 400);

    const existing = db
      .prepare(
        `SELECT id FROM medical_records WHERE student_id = ? AND school_id = ?`,
      )
      .get(student_id, req.user.school_id);
    if (existing)
      throw new AppError(
        "Medical record already exists for this student. Use PUT to update.",
        409,
      );

    const id = uuidv4();
    db.prepare(
      `INSERT INTO medical_records (id, student_id, allergies, medications, conditions, immunizations_json, emergency_contact, insurance_provider, insurance_number, blood_type, notes, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      student_id,
      allergies ?? null,
      medications ?? null,
      conditions ?? null,
      immunizations_json ?? "[]",
      emergency_contact ?? null,
      insurance_provider ?? null,
      insurance_number ?? null,
      blood_type ?? null,
      notes ?? null,
      req.user.school_id,
    );

    const record = db
      .prepare(
        `SELECT id, student_id, allergies, medications, conditions, immunizations_json, emergency_contact, insurance_provider, insurance_number, blood_type, notes, school_id, created_at, updated_at FROM medical_records WHERE id = ?`,
      )
      .get(id) as MedicalRecordRow;
    res.status(201).json({ status: "success", data: record });
  }),
);

// PUT /api/admin/medical/:id
router.put(
  "/:id",
  validate(medicalUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        `SELECT id, student_id, allergies, medications, conditions, immunizations_json, emergency_contact, insurance_provider, insurance_number, blood_type, notes, school_id, created_at, updated_at FROM medical_records WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as MedicalRecordRow | undefined;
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
      notes,
    } = req.body as Partial<{
      allergies: string;
      medications: string;
      conditions: string;
      immunizations_json: string;
      emergency_contact: string;
      insurance_provider: string;
      insurance_number: string;
      blood_type: string;
      notes: string;
    }>;
    db.prepare(
      `UPDATE medical_records SET
        allergies = ?,
        medications = ?,
        conditions = ?,
        immunizations_json = ?,
        emergency_contact = ?,
        insurance_provider = ?,
        insurance_number = ?,
        blood_type = ?,
        notes = ?,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
    ).run(
      allergies ?? existing.allergies,
      medications ?? existing.medications,
      conditions ?? existing.conditions,
      immunizations_json ?? existing.immunizations_json,
      emergency_contact ?? existing.emergency_contact,
      insurance_provider ?? existing.insurance_provider,
      insurance_number ?? existing.insurance_number,
      blood_type ?? existing.blood_type,
      notes ?? existing.notes,
      req.params.id,
    );
    res.json({ status: "success", data: null });
  }),
);

export default router;
