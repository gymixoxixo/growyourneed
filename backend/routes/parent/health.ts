import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { listGuardianChildIds } from "../../services/guardian-access";
import { AppError, catchAsync } from "../../utils/error-handler";

export interface ParentHealthRow {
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
router.use(restrictTo("parent"));

// GET /api/parent/health - medical records for children linked to this parent.
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    if (!req.user.school_id) {
      throw new AppError("School-scoped access required", 403);
    }

    const ids = listGuardianChildIds(req.user, "health");

    if (ids.length === 0) {
      res.json({ status: "success", data: [] });
      return;
    }

    const placeholders = ids.map(() => "?").join(", ");
    const rows = db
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
         WHERE m.student_id IN (${placeholders})
           AND m.school_id = ?
         ORDER BY s.name ASC, m.updated_at DESC`,
      )
      .all(...ids, req.user.school_id) as ParentHealthRow[];

    res.json({ status: "success", data: rows });
  }),
);

export default router;
