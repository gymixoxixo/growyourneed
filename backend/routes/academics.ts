import { type Response, Router } from "express";
import { z } from "zod";
import type {
  AdminAcademicAttendanceSummary,
  AdminAcademicCourseOverview,
  AdminAcademicEnrollmentRecord,
  AdminAcademicGradeDistribution,
  AdminAcademicGradeRecord,
  AdminAcademicOverview,
  AdminAcademicStudentAttendanceSummary,
  AdminStudentAcademicRecord,
} from "../../shared/admin-academics";
import { adminEnrollmentStatuses } from "../../shared/admin-academics";
import { adminAttendanceStatuses } from "../../shared/admin-attendance";
import { adminCourseStatuses } from "../../shared/admin-course-schedule";
import { adminGradePublishStatuses } from "../../shared/admin-grades";
import { qAll, qGet } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { academicsOverviewSchema, academicsStudentRecordSchema } from "../validations";

type AcademicsStudentParams = z.infer<typeof academicsStudentRecordSchema>["params"];

const courseOverviewRowSchema: z.ZodType<AdminAcademicCourseOverview> = z
  .object({
    id: z.string(),
    name: z.string(),
    code: z.string().nullable(),
    teacher_id: z.string().nullable(),
    teacher_name: z.string().nullable(),
    description: z.string().nullable(),
    credits: z.number(),
    status: z.enum(adminCourseStatuses),
    school_id: z.string(),
    enrolled_count: z.number(),
    created_at: z.string(),
    updated_at: z.string(),
  })
  .strict();

const gradeDistributionRowSchema: z.ZodType<AdminAcademicGradeDistribution> = z
  .object({
    course_id: z.string(),
    course_name: z.string().nullable(),
    average_grade: z.number().nullable(),
    total_grades: z.number(),
  })
  .strict();

const attendanceSummaryRowSchema: z.ZodType<AdminAcademicAttendanceSummary> = z
  .object({
    status: z.enum(adminAttendanceStatuses),
    count: z.number(),
  })
  .strict();

const enrollmentRowSchema: z.ZodType<AdminAcademicEnrollmentRecord> = z
  .object({
    id: z.string(),
    student_id: z.string(),
    course_id: z.string(),
    enrollment_date: z.string(),
    status: z.enum(adminEnrollmentStatuses),
    notes: z.string().nullable(),
    school_id: z.string(),
    created_at: z.string(),
    updated_at: z.string(),
    course_name: z.string().nullable(),
  })
  .strict();

const gradeRowSchema: z.ZodType<AdminAcademicGradeRecord> = z
  .object({
    id: z.string(),
    student_id: z.string(),
    course_id: z.string(),
    grade_category_id: z.string().nullable(),
    grade: z.string(),
    score: z.number().nullable(),
    weight: z.number().nullable(),
    semester: z.string().nullable(),
    comments: z.string().nullable(),
    publish_status: z.enum(adminGradePublishStatuses),
    published_at: z.string().nullable(),
    finalized_at: z.string().nullable(),
    school_id: z.string(),
    created_at: z.string(),
    updated_at: z.string(),
    course_name: z.string().nullable(),
  })
  .strict();

const studentAttendanceSummaryRowSchema: z.ZodType<AdminAcademicStudentAttendanceSummary> =
  attendanceSummaryRowSchema;

const studentExistsRowSchema = z.object({ id: z.string() }).strict();

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function requestShape(req: AuthRequest) {
  return {
    body: req.body,
    query: req.query,
    params: req.params,
  };
}

function parseStudentParams(req: AuthRequest): AcademicsStudentParams {
  return academicsStudentRecordSchema.parse(requestShape(req)).params;
}

async function assertStudentInSchool(studentId: string, schoolId: string) {
  const row = await qGet("SELECT id FROM students WHERE id = ? AND school_id = ?", [
    studentId,
    schoolId,
  ]);
  if (!row) {
    throw new AppError("Student not found", 404);
  }
  studentExistsRowSchema.parse(row);
}

function getRecentAttendanceCutoffDate(): string {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 30);
  return cutoff.toISOString().slice(0, 10);
}

router.get(
  "/",
  validate(academicsOverviewSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const courses = z.array(courseOverviewRowSchema).parse(
      await qAll<AdminAcademicCourseOverview>(
        `SELECT
             c.id,
             c.name,
             c.code,
             c.teacher_id,
             c.description,
             c.credits,
             c.status,
             c.school_id,
             c.created_at,
             c.updated_at,
             u.name as teacher_name,
             (
               SELECT COUNT(*)
               FROM enrollments e
               WHERE e.course_id = c.id
                 AND e.school_id = c.school_id
                 AND e.status = 'active'
             ) as enrolled_count
           FROM courses c
           LEFT JOIN users u ON c.teacher_id = u.id AND c.school_id = u.school_id
           WHERE c.school_id = ?
           ORDER BY c.created_at DESC`,
        [schoolId],
      ),
    );

    const gradeDistribution = z.array(gradeDistributionRowSchema).parse(
      await qAll<AdminAcademicGradeDistribution>(
        `SELECT
             g.course_id,
             c.name as course_name,
             AVG(CAST(g.grade AS REAL)) as average_grade,
             COUNT(g.id) as total_grades
           FROM grades g
           LEFT JOIN courses c ON g.course_id = c.id AND c.school_id = g.school_id
           WHERE g.school_id = ?
           GROUP BY g.course_id, c.name
           ORDER BY c.name ASC`,
        [schoolId],
      ),
    );

    const attendanceSummary = z.array(attendanceSummaryRowSchema).parse(
      await qAll<AdminAcademicAttendanceSummary>(
        `SELECT status, COUNT(*) as count
           FROM attendance
           WHERE school_id = ? AND date >= ?
           GROUP BY status
           ORDER BY status ASC`,
        [schoolId, getRecentAttendanceCutoffDate()],
      ),
    );

    const data: AdminAcademicOverview = {
      courses,
      grade_distribution: gradeDistribution,
      attendance_summary: attendanceSummary,
    };

    res.json({ status: "success", data });
  }),
);

router.get(
  "/student/:student_id",
  validate(academicsStudentRecordSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { student_id } = parseStudentParams(req);
    await assertStudentInSchool(student_id, schoolId);

    const enrollments = z.array(enrollmentRowSchema).parse(
      await qAll<AdminAcademicEnrollmentRecord>(
        `SELECT
             e.id,
             e.student_id,
             e.course_id,
             e.enrollment_date,
             e.status,
             e.notes,
             e.school_id,
             e.created_at,
             e.updated_at,
             c.name as course_name
           FROM enrollments e
           LEFT JOIN courses c ON e.course_id = c.id AND c.school_id = e.school_id
           WHERE e.student_id = ? AND e.school_id = ?
           ORDER BY e.created_at DESC`,
        [student_id, schoolId],
      ),
    );

    const grades = z.array(gradeRowSchema).parse(
      await qAll<AdminAcademicGradeRecord>(
        `SELECT
             g.id,
             g.student_id,
             g.course_id,
             g.grade_category_id,
             g.grade,
             g.score,
             g.weight,
             g.semester,
             g.comments,
             COALESCE(g.publish_status, 'published') as publish_status,
             g.published_at,
             g.finalized_at,
             g.school_id,
             g.created_at,
             g.updated_at,
             c.name as course_name
           FROM grades g
           LEFT JOIN courses c ON g.course_id = c.id AND c.school_id = g.school_id
           WHERE g.student_id = ? AND g.school_id = ?
           ORDER BY g.created_at DESC`,
        [student_id, schoolId],
      ),
    );

    const attendance = z.array(studentAttendanceSummaryRowSchema).parse(
      await qAll<AdminAcademicStudentAttendanceSummary>(
        `SELECT status, COUNT(*) as count
           FROM attendance
           WHERE student_id = ? AND school_id = ?
           GROUP BY status
           ORDER BY status ASC`,
        [student_id, schoolId],
      ),
    );

    const data: AdminStudentAcademicRecord = {
      enrollments,
      grades,
      attendance,
    };

    res.json({ status: "success", data });
  }),
);

export default router;
