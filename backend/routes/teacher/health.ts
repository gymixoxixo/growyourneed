import { Response, Router } from "express";
import type {
  TeacherHealthRecord,
  TeacherHealthResponse,
} from "../../../shared/teacher-health";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { schoolRoleStudentQuerySchema } from "../../validations";

const router = Router();
router.use(protect);
router.use(restrictTo("teacher"));

router.get(
  "/",
  validate(schoolRoleStudentQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<TeacherHealthResponse>) => {
    if (!req.user.school_id) {
      throw new AppError("School-scoped access required", 403);
    }
    const studentId =
      typeof req.query.student_id === "string" ? req.query.student_id : undefined;

    let sql = `
      SELECT DISTINCT m.id, m.student_id, s.name AS student_name, s.grade,
             m.allergies, m.medications, m.conditions, m.immunizations_json,
             m.emergency_contact, m.blood_type, m.last_clinic_visit, m.notes,
             m.school_id, m.updated_at
      FROM medical_records m
      INNER JOIN students s
        ON s.id = m.student_id
       AND s.school_id = m.school_id
      INNER JOIN enrollments e
        ON e.student_id = s.id
       AND e.school_id = s.school_id
      INNER JOIN courses c
        ON c.id = e.course_id
       AND c.school_id = s.school_id
      WHERE m.school_id = ?
        AND c.teacher_id = ?
    `;
    const params: string[] = [req.user.school_id, req.user.id];

    if (studentId) {
      sql += " AND m.student_id = ?";
      params.push(studentId);
    }

    sql += " ORDER BY s.name ASC";
    const rows = db.prepare(sql).all(...params) as TeacherHealthRecord[];

    const response: TeacherHealthResponse = {
      status: "success",
      results: rows.length,
      data: rows,
    };
    res.json(response);
  }),
);

export default router;
