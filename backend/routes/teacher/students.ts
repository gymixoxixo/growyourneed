import { type NextFunction, type Response, Router } from "express";
import { qAll, qGet } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface StudentRow {
  id: string;
  name: string;
  email: string | null;
  grade: string | null;
  status: string;
  parent_name: string | null;
  parent_email: string | null;
  parent_phone: string | null;
  date_of_birth: string | null;
  address: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const STUDENT_COLS = `s.id, s.name, s.email, s.grade, s.status,
  s.parent_name, s.parent_email, s.parent_phone,
  s.date_of_birth, s.address, s.school_id, s.created_at, s.updated_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("teacher"));

function requireTeacherSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped access required", 403);
  }
  return req.user.school_id;
}

// GET /api/teacher/students — all students enrolled in this teacher's courses
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherSchoolId(req);
    const class_id = typeof req.query.class_id === "string" ? req.query.class_id : undefined;
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const search = typeof req.query.search === "string" ? req.query.search : undefined;

    let query = `SELECT DISTINCT ${STUDENT_COLS}
      FROM students s
      JOIN enrollments e ON s.id = e.student_id
      JOIN courses c ON e.course_id = c.id
      WHERE s.school_id = ? AND c.teacher_id = ?`;
    const params: (string | number)[] = [schoolId, req.user.id];

    if (class_id) {
      query += ` AND e.course_id = (SELECT course_id FROM classes WHERE id = ? AND school_id = ?)`;
      params.push(class_id, schoolId);
    }
    if (status) {
      query += " AND s.status = ?";
      params.push(status);
    }
    if (search) {
      query += " AND (s.name LIKE ? OR s.email LIKE ?)";
      const pattern = `%${search}%`;
      params.push(pattern, pattern);
    }

    query += " ORDER BY s.name ASC";
    const data = await qAll<StudentRow>(query, params);
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/students/:id — single student (must be enrolled in teacher's course)
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireTeacherSchoolId(req);
    const data = await qGet<StudentRow>(
      `SELECT DISTINCT ${STUDENT_COLS}
         FROM students s
         JOIN enrollments e ON s.id = e.student_id
         JOIN courses c ON e.course_id = c.id
         WHERE s.id = ? AND s.school_id = ? AND c.teacher_id = ?`,
      [req.params.id, schoolId, req.user.id],
    );
    if (!data) return next(new AppError("Student not found", 404));
    res.json({ status: "success", data });
  }),
);

export default router;
