import { Response, Router } from "express";
import db from "../db";
import { AuthRequest, protect } from "../middleware/auth";
import { trackAnalyticsEvent } from "../services/analytics";
import { validate } from "../middleware/validate";
import { catchAsync } from "../utils/error-handler";
import { analyticsEventSchema } from "../validations";

const router = Router();
router.use(protect);

router.post(
  "/events",
  validate(analyticsEventSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const event = trackAnalyticsEvent({
      ...req.body,
      user_id: req.user.id,
      school_id: req.user.school_id,
      individual_account_id: req.user.individual_account_id,
      session_id: req.sessionId ?? null,
    });

    res.status(201).json({ status: "success", data: event });
  }),
);

type PeriodKey = "year" | "quarter" | "month";

function dateOffset(period: PeriodKey): string {
  if (period === "year") return "-365 days";
  if (period === "quarter") return "-90 days";
  return "-30 days";
}

function parsePeriod(raw: unknown): PeriodKey {
  if (raw === "year" || raw === "quarter") return raw;
  return "month";
}

// ── GET / — overview (attendance, grades, revenue, enrollment, course pop) ──
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sid = req.user.school_id;
    const period = parsePeriod(req.query.period);
    const offset = dateOffset(period);

    const attendance = db
      .prepare(
        `SELECT status, COUNT(*) as count
         FROM attendance
         WHERE school_id = ? AND date >= date('now', ?)
         GROUP BY status`,
      )
      .all(sid, offset);

    const gradeDistribution = db
      .prepare(
        `SELECT grade, COUNT(*) as count
         FROM grades
         WHERE school_id = ?
         GROUP BY grade ORDER BY grade`,
      )
      .all(sid);

    const revenue = db
      .prepare(
        `SELECT status, COALESCE(SUM(amount), 0) as total, COUNT(*) as count
         FROM invoices
         WHERE school_id = ?
         GROUP BY status`,
      )
      .all(sid);

    const enrollmentTrend = db
      .prepare(
        `SELECT date(created_at) as date, COUNT(*) as count
         FROM students
         WHERE school_id = ? AND created_at >= date('now', ?)
         GROUP BY date(created_at)
         ORDER BY date`,
      )
      .all(sid, offset);

    const coursePopularity = db
      .prepare(
        `SELECT c.name, COUNT(e.id) as enrollment_count
         FROM courses c
         LEFT JOIN enrollments e ON c.id = e.course_id AND e.status = 'active'
         WHERE c.school_id = ?
         GROUP BY c.id
         ORDER BY enrollment_count DESC
         LIMIT 10`,
      )
      .all(sid);

    res.json({
      status: "success",
      data: {
        attendance,
        grade_distribution: gradeDistribution,
        revenue,
        enrollment_trend: enrollmentTrend,
        course_popularity: coursePopularity,
        period,
      },
    });
  }),
);

// ── GET /finance — revenue trend, invoice aging, collection rate ─────────────
router.get(
  "/finance",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sid = req.user.school_id;
    const period = parsePeriod(req.query.period);
    const offset = dateOffset(period);

    // Monthly revenue trend (12 months rolling or within period)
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
      .all(sid, offset);

    // Invoice aging buckets
    const invoiceAging = db
      .prepare(
        `SELECT
           CASE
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
      .all(sid);

    // Collection rate summary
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
      .get(sid);

    // Top outstanding students
    const outstandingByStudent = db
      .prepare(
        `SELECT i.student_id, s.name as student_name,
                COUNT(i.id) as invoice_count,
                COALESCE(SUM(i.amount), 0) as total_outstanding
         FROM invoices i
         LEFT JOIN students s ON i.student_id = s.id
         WHERE i.school_id = ? AND i.status != 'paid'
         GROUP BY i.student_id
         ORDER BY total_outstanding DESC
         LIMIT 10`,
      )
      .all(sid);

    res.json({
      status: "success",
      data: {
        revenue_trend: revenueTrend,
        invoice_aging: invoiceAging,
        collection_summary: collectionSummary,
        outstanding_by_student: outstandingByStudent,
        period,
      },
    });
  }),
);

// ── GET /students — enrollment, grades, attendance, at-risk ─────────────────
router.get(
  "/students",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sid = req.user.school_id;
    const period = parsePeriod(req.query.period);
    const offset = dateOffset(period);

    // Enrollment curve
    const enrollmentCurve = db
      .prepare(
        `SELECT date(created_at) as date, COUNT(*) as count
         FROM students
         WHERE school_id = ? AND created_at >= date('now', ?)
         GROUP BY date(created_at)
         ORDER BY date`,
      )
      .all(sid, offset);

    // Grade distribution
    const gradeDistribution = db
      .prepare(
        `SELECT grade, COUNT(*) as count
         FROM grades
         WHERE school_id = ?
         GROUP BY grade ORDER BY grade`,
      )
      .all(sid);

    // Subject score averages
    const subjectAverages = db
      .prepare(
        `SELECT subject, ROUND(AVG(score), 1) as avg_score, COUNT(*) as count
         FROM grades
         WHERE school_id = ?
         GROUP BY subject
         ORDER BY avg_score DESC`,
      )
      .all(sid);

    // Attendance summary
    const attendanceSummary = db
      .prepare(
        `SELECT status, COUNT(*) as count
         FROM attendance
         WHERE school_id = ? AND date >= date('now', ?)
         GROUP BY status`,
      )
      .all(sid, offset);

    // Student status breakdown
    const statusBreakdown = db
      .prepare(
        `SELECT status, COUNT(*) as count
         FROM students
         WHERE school_id = ?
         GROUP BY status`,
      )
      .all(sid);

    // At-risk: students with attendance absent >= 20% in period
    const atRiskStudents = db
      .prepare(
        `SELECT a.student_id, s.name, s.grade,
                COUNT(*) as total_days,
                SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) as absent_days,
                ROUND(100.0 * SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) / COUNT(*), 1) as absent_pct
         FROM attendance a
         LEFT JOIN students s ON a.student_id = s.id
         WHERE a.school_id = ? AND a.date >= date('now', ?)
         GROUP BY a.student_id
         HAVING absent_pct >= 20
         ORDER BY absent_pct DESC
         LIMIT 15`,
      )
      .all(sid, offset);

    res.json({
      status: "success",
      data: {
        enrollment_curve: enrollmentCurve,
        grade_distribution: gradeDistribution,
        subject_averages: subjectAverages,
        attendance_summary: attendanceSummary,
        status_breakdown: statusBreakdown,
        at_risk_students: atRiskStudents,
        period,
      },
    });
  }),
);

// ── GET /staff — headcount, leave utilization, attendance ────────────────────
router.get(
  "/staff",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sid = req.user.school_id;
    const period = parsePeriod(req.query.period);
    const offset = dateOffset(period);

    // Staff headcount by role
    const headcountByRole = db
      .prepare(
        `SELECT role, COUNT(*) as count
         FROM users
         WHERE school_id = ? AND role != 'student'
         GROUP BY role`,
      )
      .all(sid);

    // Leave utilization by type
    const leaveByType = db
      .prepare(
        `SELECT leave_type, status, COUNT(*) as count
         FROM leave_requests
         WHERE school_id = ? AND created_at >= date('now', ?)
         GROUP BY leave_type, status`,
      )
      .all(sid, offset);

    // Leave approval rate
    const leaveApprovalRate = db
      .prepare(
        `SELECT
           COUNT(*) as total,
           SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved,
           SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
           SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected
         FROM leave_requests
         WHERE school_id = ? AND created_at >= date('now', ?)`,
      )
      .get(sid, offset);

    // Payroll summary by month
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
      .all(sid, offset);

    // Recruitment pipeline
    const recruitmentPipeline = db
      .prepare(
        `SELECT status, COUNT(*) as count
         FROM recruitment
         WHERE school_id = ?
         GROUP BY status`,
      )
      .all(sid);

    res.json({
      status: "success",
      data: {
        headcount_by_role: headcountByRole,
        leave_by_type: leaveByType,
        leave_approval_rate: leaveApprovalRate,
        payroll_trend: payrollTrend,
        recruitment_pipeline: recruitmentPipeline,
        period,
      },
    });
  }),
);

// ── GET /academic — courses, pass rates, assignments, schedule ───────────────
router.get(
  "/academic",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sid = req.user.school_id;

    // Course popularity (active enrollments)
    const coursePopularity = db
      .prepare(
        `SELECT c.name, c.id,
                COUNT(CASE WHEN e.status = 'active' THEN 1 END) as active_enrollments,
                COUNT(e.id) as total_enrollments
         FROM courses c
         LEFT JOIN enrollments e ON c.id = e.course_id
         WHERE c.school_id = ?
         GROUP BY c.id
         ORDER BY active_enrollments DESC
         LIMIT 15`,
      )
      .all(sid);

    // Pass rate by subject (score >= 60 = pass)
    const passRates = db
      .prepare(
        `SELECT subject,
                COUNT(*) as total,
                SUM(CASE WHEN score >= 60 THEN 1 ELSE 0 END) as passed,
                ROUND(100.0 * SUM(CASE WHEN score >= 60 THEN 1 ELSE 0 END) / COUNT(*), 1) as pass_rate,
                ROUND(AVG(score), 1) as avg_score
         FROM grades
         WHERE school_id = ?
         GROUP BY subject
         ORDER BY pass_rate DESC`,
      )
      .all(sid);

    // Assignment completion rate
    const assignmentStats = db
      .prepare(
        `SELECT
           COUNT(*) as total_assignments,
           SUM(CASE WHEN status = 'submitted' OR status = 'graded' THEN 1 ELSE 0 END) as submitted,
           SUM(CASE WHEN status = 'overdue' THEN 1 ELSE 0 END) as overdue,
           SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending
         FROM assignments
         WHERE school_id = ?`,
      )
      .get(sid);

    // Grade distribution across all subjects
    const overallGradeDistribution = db
      .prepare(
        `SELECT grade, COUNT(*) as count
         FROM grades
         WHERE school_id = ?
         GROUP BY grade ORDER BY grade`,
      )
      .all(sid);

    // Classes by level
    const classesByLevel = db
      .prepare(
        `SELECT level, COUNT(*) as count
         FROM classes
         WHERE school_id = ?
         GROUP BY level`,
      )
      .all(sid);

    res.json({
      status: "success",
      data: {
        course_popularity: coursePopularity,
        pass_rates: passRates,
        assignment_stats: assignmentStats,
        grade_distribution: overallGradeDistribution,
        classes_by_level: classesByLevel,
      },
    });
  }),
);

export default router;
