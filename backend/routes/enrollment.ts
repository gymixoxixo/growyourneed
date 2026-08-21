import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminEnrollment,
  AdminEnrollmentCreatePayload,
  AdminEnrollmentStatus,
} from "../../shared/admin-enrollment";
import {
  adminEnrollmentDefaultLimit,
  adminEnrollmentPageMaxLimit,
} from "../../shared/admin-enrollment";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  enrollmentCreateSchema,
  enrollmentIdSchema,
  enrollmentListSchema,
  enrollmentStatusUpdateSchema,
} from "../validations";

const ENROLLMENT_SELECT = `
  e.id,
  e.student_id,
  e.course_id,
  e.enrollment_date,
  e.status,
  e.notes,
  e.school_id,
  e.created_at,
  e.updated_at,
  s.name AS student_name,
  c.name AS course_name
`;

interface IdentityRow {
  id: string;
}

interface EnrollmentCountRow {
  count: number | string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped enrollment access required", 403);
  }
  return req.user.school_id;
}

function toNumber(value: number | string): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

async function ensureStudent(id: string, schoolId: string) {
  const student = await qGet<IdentityRow>(
    "SELECT id FROM students WHERE id = ? AND school_id = ?",
    [id, schoolId],
  );
  if (!student) {
    throw new AppError("Student not found", 404);
  }
  return student;
}

async function ensureCourse(id: string, schoolId: string) {
  const course = await qGet<IdentityRow>("SELECT id FROM courses WHERE id = ? AND school_id = ?", [
    id,
    schoolId,
  ]);
  if (!course) {
    throw new AppError("Course not found", 404);
  }
  return course;
}

function selectEnrollment(id: string, schoolId: string): Promise<AdminEnrollment | undefined> {
  return qGet<AdminEnrollment>(
    `SELECT ${ENROLLMENT_SELECT}
     FROM enrollments e
     LEFT JOIN students s ON s.id = e.student_id AND s.school_id = e.school_id
     LEFT JOIN courses c ON c.id = e.course_id AND c.school_id = e.school_id
     WHERE e.id = ? AND e.school_id = ?`,
    [id, schoolId],
  );
}

router.get(
  "/",
  validate(enrollmentListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const status =
      typeof req.query.status === "string"
        ? (req.query.status as AdminEnrollmentStatus)
        : undefined;
    const studentId = typeof req.query.student_id === "string" ? req.query.student_id : "";
    const courseId = typeof req.query.course_id === "string" ? req.query.course_id : "";
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(
      Math.max(1, Number(req.query.limit) || adminEnrollmentDefaultLimit),
      adminEnrollmentPageMaxLimit,
    );
    const offset = (page - 1) * limit;

    const params: string[] = [schoolId];
    let whereClause = "WHERE e.school_id = ?";
    if (status) {
      whereClause += " AND e.status = ?";
      params.push(status);
    }
    if (studentId.length > 0) {
      whereClause += " AND e.student_id = ?";
      params.push(studentId);
    }
    if (courseId.length > 0) {
      whereClause += " AND e.course_id = ?";
      params.push(courseId);
    }

    const countRow = await qGet<EnrollmentCountRow>(
      `SELECT COUNT(*) AS count FROM enrollments e ${whereClause}`,
      params,
    );
    const total = toNumber(countRow?.count ?? 0);
    const data = await qAll<AdminEnrollment>(
      `SELECT ${ENROLLMENT_SELECT}
       FROM enrollments e
       LEFT JOIN students s ON s.id = e.student_id AND s.school_id = e.school_id
       LEFT JOIN courses c ON c.id = e.course_id AND c.school_id = e.school_id
       ${whereClause}
       ORDER BY e.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    res.json({
      status: "success",
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  }),
);

router.get(
  "/:id",
  validate(enrollmentIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await selectEnrollment(req.params.id, schoolId);
    if (!data) {
      throw new AppError("Enrollment not found", 404);
    }
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(enrollmentCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { student_id, course_id, enrollment_date } = req.body as AdminEnrollmentCreatePayload;
    await ensureStudent(student_id, schoolId);
    await ensureCourse(course_id, schoolId);

    const duplicate = await qGet<IdentityRow>(
      `SELECT id
       FROM enrollments
       WHERE student_id = ? AND course_id = ? AND school_id = ?`,
      [student_id, course_id, schoolId],
    );
    if (duplicate) {
      throw new AppError("Student is already enrolled in this course", 409);
    }

    const id = uuidv4();
    await qRun(
      `INSERT INTO enrollments (
        id, student_id, course_id, enrollment_date, status, school_id
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        id,
        student_id,
        course_id,
        enrollment_date || new Date().toISOString().split("T")[0],
        "active",
        schoolId,
      ],
    );
    const data = await selectEnrollment(id, schoolId);
    if (!data) {
      throw new AppError("Created enrollment could not be loaded", 500);
    }
    res.status(201).json({ status: "success", data });
  }),
);

router.patch(
  "/:id/status",
  validate(enrollmentStatusUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await selectEnrollment(req.params.id, schoolId);
    if (!existing) {
      throw new AppError("Enrollment not found", 404);
    }
    const { status } = req.body as { status: AdminEnrollmentStatus };
    await qRun(
      `UPDATE enrollments
       SET status = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [status, req.params.id, schoolId],
    );
    const data = await selectEnrollment(req.params.id, schoolId);
    if (!data) {
      throw new AppError("Updated enrollment could not be loaded", 500);
    }
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(enrollmentIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await qGet<IdentityRow>(
      "SELECT id FROM enrollments WHERE id = ? AND school_id = ?",
      [req.params.id, schoolId],
    );
    if (!existing) {
      throw new AppError("Enrollment not found", 404);
    }
    await qRun("DELETE FROM enrollments WHERE id = ? AND school_id = ?", [req.params.id, schoolId]);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
