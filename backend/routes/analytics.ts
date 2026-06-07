import { Router } from "express";
import type { Response } from "express";
import type {
  AdminAnalyticsAcademic,
  AdminAnalyticsAcademicCoursePopularityRow,
  AdminAnalyticsAcademicResponse,
  AdminAnalyticsAssignmentStats,
  AdminAnalyticsAtRiskStudent,
  AdminAnalyticsAttendanceRow,
  AdminAnalyticsClassesByLevelRow,
  AdminAnalyticsCollectionSummary,
  AdminAnalyticsCoursePopularityRow,
  AdminAnalyticsEnrollmentTrendRow,
  AdminAnalyticsFinance,
  AdminAnalyticsFinanceResponse,
  AdminAnalyticsGradeDistributionRow,
  AdminAnalyticsHeadcountByRoleRow,
  AdminAnalyticsInvoiceAgingRow,
  AdminAnalyticsLeaveApprovalRate,
  AdminAnalyticsLeaveByTypeRow,
  AdminAnalyticsOutstandingStudentRow,
  AdminAnalyticsPassRateRow,
  AdminAnalyticsPayrollTrendRow,
  AdminAnalyticsPeriod,
  AdminAnalyticsRecruitmentPipelineRow,
  AdminAnalyticsRevenueRow,
  AdminAnalyticsRevenueTrendRow,
  AdminAnalyticsStaff,
  AdminAnalyticsStaffResponse,
  AdminAnalyticsStudents,
  AdminAnalyticsStudentsResponse,
  AdminAnalyticsStudentStatusRow,
  AdminAnalyticsSubjectAverageRow,
  AdminAnalyticsOverview,
  AdminAnalyticsOverviewResponse,
} from "../../shared/admin-analytics";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { recordAnalyticsEvent } from "../services/analytics";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  adminAnalyticsAcademicReadSchema,
  adminAnalyticsPeriodReadSchema,
  analyticsEventSchema,
} from "../validations";

const router = Router();
router.use(protect);

function requireAdminAnalyticsSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped analytics access required", 403);
  }
  return req.user.school_id;
}

function parsePeriod(raw: string | undefined): AdminAnalyticsPeriod {
  if (raw === "year" || raw === "quarter") return raw;
  return "month";
}

function dateOffset(period: AdminAnalyticsPeriod): string {
  if (period === "year") return "-365 days";
  if (period === "quarter") return "-90 days";
  return "-30 days";
}

router.post(
  "/events",
  validate(analyticsEventSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const event = recordAnalyticsEvent({
      ...req.body,
      user_id: req.user.id,
      school_id: req.user.school_id,
      individual_account_id: req.user.individual_account_id,
      session_id: req.sessionId ?? null,
    });

    res.status(201).json({ status: "success", data: event });
  }),
);

// GET /api/analytics - overview (attendance, grades, revenue, enrollment, course popularity)
router.get(
  "/",
  restrictTo("admin"),
  validate(adminAnalyticsPeriodReadSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<AdminAnalyticsOverviewResponse>) => {
      const schoolId = requireAdminAnalyticsSchoolId(req);
      const period = parsePeriod(
        typeof req.query.period === "string" ? req.query.period : undefined,
      );
      const offset = dateOffset(period);

      const attendance = db
        .prepare(
          `SELECT status, COUNT(*) as count
             FROM attendance
            WHERE school_id = ? AND date >= date('now', ?)
            GROUP BY status`,
        )
        .all(schoolId, offset) as AdminAnalyticsAttendanceRow[];

      const gradeDistribution = db
        .prepare(
          `SELECT grade, COUNT(*) as count
             FROM grades
            WHERE school_id = ?
            GROUP BY grade
            ORDER BY grade`,
        )
        .all(schoolId) as AdminAnalyticsGradeDistributionRow[];

      const revenue = db
        .prepare(
          `SELECT status, COALESCE(SUM(amount), 0) as total, COUNT(*) as count
             FROM invoices
            WHERE school_id = ?
            GROUP BY status`,
        )
        .all(schoolId) as AdminAnalyticsRevenueRow[];

      const enrollmentTrend = db
        .prepare(
          `SELECT date(created_at) as date, COUNT(*) as count
             FROM students
            WHERE school_id = ? AND created_at >= date('now', ?)
            GROUP BY date(created_at)
            ORDER BY date`,
        )
        .all(schoolId, offset) as AdminAnalyticsEnrollmentTrendRow[];

      const coursePopularity = db
        .prepare(
          `SELECT c.name, COUNT(e.id) as enrollment_count
             FROM courses c
             LEFT JOIN enrollments e
               ON e.course_id = c.id
              AND e.school_id = c.school_id
              AND e.status = 'active'
            WHERE c.school_id = ?
            GROUP BY c.id, c.name
            ORDER BY enrollment_count DESC, c.name ASC
            LIMIT 10`,
        )
        .all(schoolId) as AdminAnalyticsCoursePopularityRow[];

      const data: AdminAnalyticsOverview = {
        attendance,
        grade_distribution: gradeDistribution,
        revenue,
        enrollment_trend: enrollmentTrend,
        course_popularity: coursePopularity,
        period,
      };

      res.json({ status: "success", data });
    },
  ),
);

// GET /api/analytics/finance - revenue trend, invoice aging, collection rate
router.get(
  "/finance",
  restrictTo("admin"),
  validate(adminAnalyticsPeriodReadSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<AdminAnalyticsFinanceResponse>) => {
      const schoolId = requireAdminAnalyticsSchoolId(req);
      const period = parsePeriod(
        typeof req.query.period === "string" ? req.query.period : undefined,
      );
      const offset = dateOffset(period);

      const revenueTrend = db
        .prepare(
          `SELECT strftime('%Y-%m', created_at) as month,
                  COALESCE(SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END), 0) as paid,
                  COALESCE(SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END), 0) as pending,
                  COALESCE(SUM(CASE WHEN status = 'overdue' THEN amount ELSE 0 END), 0) as overdue,
                  COUNT(*) as invoice_count
             FROM invoices
            WHERE school_id = ? AND created_at >= date('now', ?)
            GROUP BY strftime('%Y-%m', created_at)
            ORDER BY month`,
        )
        .all(schoolId, offset) as AdminAnalyticsRevenueTrendRow[];

      const invoiceAging = db
        .prepare(
          `SELECT
             CASE
               WHEN due_date IS NULL THEN 'current'
               WHEN due_date >= date('now') THEN 'current'
               WHEN due_date >= date('now', '-30 days') THEN '1-30 days'
               WHEN due_date >= date('now', '-60 days') THEN '31-60 days'
               WHEN due_date >= date('now', '-90 days') THEN '61-90 days'
               ELSE '90+ days'
             END as bucket,
             COUNT(*) as count,
             COALESCE(SUM(amount), 0) as total
             FROM invoices
            WHERE school_id = ? AND status != 'paid'
            GROUP BY bucket`,
        )
        .all(schoolId) as AdminAnalyticsInvoiceAgingRow[];

      const collectionSummary = db
        .prepare(
          `SELECT
             COALESCE(SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END), 0) as collected,
             COALESCE(SUM(CASE WHEN status != 'paid' THEN amount ELSE 0 END), 0) as outstanding,
             COALESCE(SUM(amount), 0) as total,
             COUNT(CASE WHEN status = 'paid' THEN 1 END) as paid_count,
             COUNT(*) as total_count
             FROM invoices
            WHERE school_id = ?`,
        )
        .get(schoolId) as AdminAnalyticsCollectionSummary;

      const outstandingByStudent = db
        .prepare(
          `SELECT i.student_id,
                  s.name as student_name,
                  COUNT(i.id) as invoice_count,
                  COALESCE(SUM(i.amount), 0) as total_outstanding
             FROM invoices i
             LEFT JOIN students s
               ON s.id = i.student_id
              AND s.school_id = i.school_id
            WHERE i.school_id = ? AND i.status != 'paid'
            GROUP BY i.student_id, s.name
            ORDER BY total_outstanding DESC
            LIMIT 10`,
        )
        .all(schoolId) as AdminAnalyticsOutstandingStudentRow[];

      const data: AdminAnalyticsFinance = {
        revenue_trend: revenueTrend,
        invoice_aging: invoiceAging,
        collection_summary: collectionSummary,
        outstanding_by_student: outstandingByStudent,
        period,
      };

      res.json({ status: "success", data });
    },
  ),
);

// GET /api/analytics/students - enrollment, grades, attendance, at-risk
router.get(
  "/students",
  restrictTo("admin"),
  validate(adminAnalyticsPeriodReadSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<AdminAnalyticsStudentsResponse>) => {
      const schoolId = requireAdminAnalyticsSchoolId(req);
      const period = parsePeriod(
        typeof req.query.period === "string" ? req.query.period : undefined,
      );
      const offset = dateOffset(period);

      const enrollmentCurve = db
        .prepare(
          `SELECT date(created_at) as date, COUNT(*) as count
             FROM students
            WHERE school_id = ? AND created_at >= date('now', ?)
            GROUP BY date(created_at)
            ORDER BY date`,
        )
        .all(schoolId, offset) as AdminAnalyticsEnrollmentTrendRow[];

      const gradeDistribution = db
        .prepare(
          `SELECT grade, COUNT(*) as count
             FROM grades
            WHERE school_id = ?
            GROUP BY grade
            ORDER BY grade`,
        )
        .all(schoolId) as AdminAnalyticsGradeDistributionRow[];

      const subjectAverages = db
        .prepare(
          `SELECT COALESCE(c.name, 'Unassigned Course') as subject,
                  ROUND(AVG(g.score), 1) as avg_score,
                  COUNT(*) as count
             FROM grades g
             LEFT JOIN courses c
               ON c.id = g.course_id
              AND c.school_id = g.school_id
            WHERE g.school_id = ? AND g.score IS NOT NULL
            GROUP BY COALESCE(c.name, 'Unassigned Course')
            ORDER BY avg_score DESC`,
        )
        .all(schoolId) as AdminAnalyticsSubjectAverageRow[];

      const attendanceSummary = db
        .prepare(
          `SELECT status, COUNT(*) as count
             FROM attendance
            WHERE school_id = ? AND date >= date('now', ?)
            GROUP BY status`,
        )
        .all(schoolId, offset) as AdminAnalyticsAttendanceRow[];

      const statusBreakdown = db
        .prepare(
          `SELECT status, COUNT(*) as count
             FROM students
            WHERE school_id = ?
            GROUP BY status`,
        )
        .all(schoolId) as AdminAnalyticsStudentStatusRow[];

      const atRiskStudents = db
        .prepare(
          `SELECT a.student_id,
                  s.name,
                  s.grade,
                  COUNT(a.id) as total_days,
                  SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) as absent_days,
                  ROUND(100.0 * SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) / COUNT(a.id), 1) as absent_pct
             FROM attendance a
             LEFT JOIN students s
               ON s.id = a.student_id
              AND s.school_id = a.school_id
            WHERE a.school_id = ? AND a.date >= date('now', ?)
            GROUP BY a.student_id, s.name, s.grade
           HAVING absent_pct >= 20
            ORDER BY absent_pct DESC
            LIMIT 15`,
        )
        .all(schoolId, offset) as AdminAnalyticsAtRiskStudent[];

      const data: AdminAnalyticsStudents = {
        enrollment_curve: enrollmentCurve,
        grade_distribution: gradeDistribution,
        subject_averages: subjectAverages,
        attendance_summary: attendanceSummary,
        status_breakdown: statusBreakdown,
        at_risk_students: atRiskStudents,
        period,
      };

      res.json({ status: "success", data });
    },
  ),
);

// GET /api/analytics/staff - headcount, leave utilization, payroll, recruitment
router.get(
  "/staff",
  restrictTo("admin"),
  validate(adminAnalyticsPeriodReadSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<AdminAnalyticsStaffResponse>) => {
      const schoolId = requireAdminAnalyticsSchoolId(req);
      const period = parsePeriod(
        typeof req.query.period === "string" ? req.query.period : undefined,
      );
      const offset = dateOffset(period);

      const headcountByRole = db
        .prepare(
          `SELECT role, COUNT(*) as count
             FROM users
            WHERE school_id = ? AND role != 'student'
            GROUP BY role`,
        )
        .all(schoolId) as AdminAnalyticsHeadcountByRoleRow[];

      const leaveByType = db
        .prepare(
          `SELECT type as leave_type, status, COUNT(*) as count
             FROM leave_requests
            WHERE school_id = ? AND created_at >= date('now', ?)
            GROUP BY type, status`,
        )
        .all(schoolId, offset) as AdminAnalyticsLeaveByTypeRow[];

      const leaveApprovalRate = db
        .prepare(
          `SELECT
             COUNT(*) as total,
             COALESCE(SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END), 0) as approved,
             COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) as pending,
             COALESCE(SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END), 0) as rejected
             FROM leave_requests
            WHERE school_id = ? AND created_at >= date('now', ?)`,
        )
        .get(schoolId, offset) as AdminAnalyticsLeaveApprovalRate;

      const payrollTrend = db
        .prepare(
          `SELECT strftime('%Y-%m', pay_date) as month,
                  COALESCE(SUM(amount), 0) as total,
                  COUNT(*) as count
             FROM payroll
            WHERE school_id = ? AND pay_date >= date('now', ?)
            GROUP BY strftime('%Y-%m', pay_date)
            ORDER BY month`,
        )
        .all(schoolId, offset) as AdminAnalyticsPayrollTrendRow[];

      const recruitmentPipeline = db
        .prepare(
          `SELECT status, COUNT(*) as count
             FROM recruitment
            WHERE school_id = ?
            GROUP BY status`,
        )
        .all(schoolId) as AdminAnalyticsRecruitmentPipelineRow[];

      const data: AdminAnalyticsStaff = {
        headcount_by_role: headcountByRole,
        leave_by_type: leaveByType,
        leave_approval_rate: leaveApprovalRate,
        payroll_trend: payrollTrend,
        recruitment_pipeline: recruitmentPipeline,
        period,
      };

      res.json({ status: "success", data });
    },
  ),
);

// GET /api/analytics/academic - courses, pass rates, assignments, classes
router.get(
  "/academic",
  restrictTo("admin"),
  validate(adminAnalyticsAcademicReadSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<AdminAnalyticsAcademicResponse>) => {
      const schoolId = requireAdminAnalyticsSchoolId(req);

      const coursePopularity = db
        .prepare(
          `SELECT c.id,
                  c.name,
                  COUNT(CASE WHEN e.status = 'active' THEN 1 END) as active_enrollments,
                  COUNT(e.id) as total_enrollments
             FROM courses c
             LEFT JOIN enrollments e
               ON e.course_id = c.id
              AND e.school_id = c.school_id
            WHERE c.school_id = ?
            GROUP BY c.id, c.name
            ORDER BY active_enrollments DESC, c.name ASC
            LIMIT 15`,
        )
        .all(schoolId) as AdminAnalyticsAcademicCoursePopularityRow[];

      const passRates = db
        .prepare(
          `SELECT COALESCE(c.name, 'Unassigned Course') as subject,
                  COUNT(*) as total,
                  COALESCE(SUM(CASE WHEN g.score >= 60 THEN 1 ELSE 0 END), 0) as passed,
                  ROUND(100.0 * COALESCE(SUM(CASE WHEN g.score >= 60 THEN 1 ELSE 0 END), 0) / COUNT(*), 1) as pass_rate,
                  ROUND(AVG(g.score), 1) as avg_score
             FROM grades g
             LEFT JOIN courses c
               ON c.id = g.course_id
              AND c.school_id = g.school_id
            WHERE g.school_id = ? AND g.score IS NOT NULL
            GROUP BY COALESCE(c.name, 'Unassigned Course')
            ORDER BY pass_rate DESC, subject ASC`,
        )
        .all(schoolId) as AdminAnalyticsPassRateRow[];

      const assignmentStats =
        (db
          .prepare(
            `SELECT
               COUNT(a.id) as total_assignments,
               COALESCE(SUM(CASE
                 WHEN EXISTS (
                   SELECT 1 FROM submissions sub
                    WHERE sub.assignment_id = a.id
                      AND sub.school_id = a.school_id
                 ) THEN 1 ELSE 0 END), 0) as submitted,
               COALESCE(SUM(CASE
                 WHEN a.status = 'active'
                  AND a.due_date IS NOT NULL
                  AND date(a.due_date) < date('now')
                  AND NOT EXISTS (
                    SELECT 1 FROM submissions sub
                     WHERE sub.assignment_id = a.id
                       AND sub.school_id = a.school_id
                  ) THEN 1 ELSE 0 END), 0) as overdue,
               COALESCE(SUM(CASE
                 WHEN a.status = 'active'
                  AND (a.due_date IS NULL OR date(a.due_date) >= date('now'))
                  AND NOT EXISTS (
                    SELECT 1 FROM submissions sub
                     WHERE sub.assignment_id = a.id
                       AND sub.school_id = a.school_id
                  ) THEN 1 ELSE 0 END), 0) as pending
               FROM assignments a
              WHERE a.school_id = ?`,
          )
          .get(schoolId) as AdminAnalyticsAssignmentStats | undefined) ?? {
          total_assignments: 0,
          submitted: 0,
          overdue: 0,
          pending: 0,
        };

      const gradeDistribution = db
        .prepare(
          `SELECT grade, COUNT(*) as count
             FROM grades
            WHERE school_id = ?
            GROUP BY grade
            ORDER BY grade`,
        )
        .all(schoolId) as AdminAnalyticsGradeDistributionRow[];

      const classesByLevel = db
        .prepare(
          `SELECT COALESCE(c.name, 'Unassigned Course') as level,
                  COUNT(cl.id) as count
             FROM classes cl
             LEFT JOIN courses c
               ON c.id = cl.course_id
              AND c.school_id = cl.school_id
            WHERE cl.school_id = ?
            GROUP BY COALESCE(c.name, 'Unassigned Course')
            ORDER BY count DESC, level ASC`,
        )
        .all(schoolId) as AdminAnalyticsClassesByLevelRow[];

      const data: AdminAnalyticsAcademic = {
        course_popularity: coursePopularity,
        pass_rates: passRates,
        assignment_stats: assignmentStats,
        grade_distribution: gradeDistribution,
        classes_by_level: classesByLevel,
      };

      res.json({ status: "success", data });
    },
  ),
);

export default router;
