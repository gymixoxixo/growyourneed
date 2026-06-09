import type { Response } from "express";
import { Router } from "express";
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
  AdminAnalyticsOverview,
  AdminAnalyticsOverviewResponse,
  AdminAnalyticsPassRateRow,
  AdminAnalyticsPayrollTrendRow,
  AdminAnalyticsPeriod,
  AdminAnalyticsRecruitmentPipelineRow,
  AdminAnalyticsRevenueRow,
  AdminAnalyticsRevenueTrendRow,
  AdminAnalyticsStaff,
  AdminAnalyticsStaffResponse,
  AdminAnalyticsStudentStatusRow,
  AdminAnalyticsStudents,
  AdminAnalyticsStudentsResponse,
  AdminAnalyticsSubjectAverageRow,
} from "../../shared/admin-analytics";
import { qAll, qGet } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { recordAnalyticsEvent } from "../services/analytics";
import { AppError, catchAsync } from "../utils/error-handler";
import { parseDatabaseTimestampMs } from "../utils/timestamps";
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
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - (period === "year" ? 365 : period === "quarter" ? 90 : 30));
  return date.toISOString().slice(0, 10);
}

type NumericRowValue = number | string | null;

interface CountStorageRow {
  count: NumericRowValue;
}

interface CreatedAtStorageRow {
  created_at: string | null;
}

interface RevenueTrendStorageRow {
  status: string | null;
  amount: NumericRowValue;
  created_at: string | null;
}

interface InvoiceAgingStorageRow {
  due_date: string | null;
  amount: NumericRowValue;
}

interface AttendanceRiskStorageRow {
  student_id: string;
  name: string | null;
  grade: string | null;
  status: string | null;
}

interface PayrollStorageRow {
  pay_date: string | null;
  amount: NumericRowValue;
}

interface AcademicGradeStorageRow {
  subject: string;
  score: NumericRowValue;
}

interface AssignmentStorageRow {
  id: string;
  status: string | null;
  due_date: string | null;
  submission_count: NumericRowValue;
}

const toFiniteNumber = (value: NumericRowValue | undefined) => {
  if (value == null) {
    return 0;
  }

  const numeric = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
};

const roundToOneDecimal = (value: number) => Math.round(value * 10) / 10;

const getDateKey = (value: string | null | undefined) => {
  const parsed = parseDatabaseTimestampMs(value);
  return parsed === null ? null : new Date(parsed).toISOString().slice(0, 10);
};

const getMonthKey = (value: string | null | undefined) => {
  const parsed = parseDatabaseTimestampMs(value);
  return parsed === null ? null : new Date(parsed).toISOString().slice(0, 7);
};

const groupCreatedAtByDate = (rows: CreatedAtStorageRow[]): AdminAnalyticsEnrollmentTrendRow[] => {
  const counts = new Map<string, number>();

  for (const row of rows) {
    const date = getDateKey(row.created_at);
    if (date) {
      counts.set(date, (counts.get(date) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([date, count]) => ({ date, count }))
    .sort((left, right) => left.date.localeCompare(right.date));
};

const mapCountRows = <T extends { count: NumericRowValue }>(
  rows: T[],
): Array<Omit<T, "count"> & { count: number }> =>
  rows.map((row) => ({ ...row, count: toFiniteNumber(row.count) }));

const invoiceBucketForDueDate = (
  dueDate: string | null,
): AdminAnalyticsInvoiceAgingRow["bucket"] => {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const dueMs = parseDatabaseTimestampMs(dueDate);

  if (dueMs === null) {
    return "current";
  }

  const due = new Date(dueMs);
  due.setUTCHours(0, 0, 0, 0);
  const ageDays = Math.floor((today.getTime() - due.getTime()) / 86_400_000);

  if (ageDays <= 0) return "current";
  if (ageDays <= 30) return "1-30 days";
  if (ageDays <= 60) return "31-60 days";
  if (ageDays <= 90) return "61-90 days";
  return "90+ days";
};

const buildRevenueTrend = (rows: RevenueTrendStorageRow[]): AdminAnalyticsRevenueTrendRow[] => {
  const byMonth = new Map<string, AdminAnalyticsRevenueTrendRow>();

  for (const row of rows) {
    const month = getMonthKey(row.created_at);
    if (!month) continue;

    const current =
      byMonth.get(month) ??
      ({
        month,
        paid: 0,
        pending: 0,
        overdue: 0,
        invoice_count: 0,
      } satisfies AdminAnalyticsRevenueTrendRow);
    const amount = toFiniteNumber(row.amount);

    if (row.status === "paid") current.paid += amount;
    if (row.status === "pending") current.pending += amount;
    if (row.status === "overdue") current.overdue += amount;
    current.invoice_count += 1;
    byMonth.set(month, current);
  }

  return Array.from(byMonth.values()).sort((left, right) => left.month.localeCompare(right.month));
};

const buildInvoiceAging = (rows: InvoiceAgingStorageRow[]): AdminAnalyticsInvoiceAgingRow[] => {
  const byBucket = new Map<
    AdminAnalyticsInvoiceAgingRow["bucket"],
    AdminAnalyticsInvoiceAgingRow
  >();

  for (const row of rows) {
    const bucket = invoiceBucketForDueDate(row.due_date);
    const current = byBucket.get(bucket) ?? { bucket, count: 0, total: 0 };
    current.count += 1;
    current.total += toFiniteNumber(row.amount);
    byBucket.set(bucket, current);
  }

  const bucketOrder: AdminAnalyticsInvoiceAgingRow["bucket"][] = [
    "current",
    "1-30 days",
    "31-60 days",
    "61-90 days",
    "90+ days",
  ];
  return bucketOrder.flatMap((bucket) => {
    const row = byBucket.get(bucket);
    return row ? [row] : [];
  });
};

const buildAtRiskStudents = (rows: AttendanceRiskStorageRow[]): AdminAnalyticsAtRiskStudent[] => {
  const byStudent = new Map<string, AdminAnalyticsAtRiskStudent>();

  for (const row of rows) {
    const current =
      byStudent.get(row.student_id) ??
      ({
        student_id: row.student_id,
        name: row.name,
        grade: row.grade,
        total_days: 0,
        absent_days: 0,
        absent_pct: 0,
      } satisfies AdminAnalyticsAtRiskStudent);
    current.total_days += 1;
    if (row.status === "absent") {
      current.absent_days += 1;
    }
    byStudent.set(row.student_id, current);
  }

  return Array.from(byStudent.values())
    .map((row) => ({
      ...row,
      absent_pct:
        row.total_days > 0 ? roundToOneDecimal((row.absent_days / row.total_days) * 100) : 0,
    }))
    .filter((row) => row.absent_pct >= 20)
    .sort((left, right) => right.absent_pct - left.absent_pct)
    .slice(0, 15);
};

const buildPayrollTrend = (rows: PayrollStorageRow[]): AdminAnalyticsPayrollTrendRow[] => {
  const byMonth = new Map<string, AdminAnalyticsPayrollTrendRow>();

  for (const row of rows) {
    const month = getMonthKey(row.pay_date);
    if (!month) continue;

    const current = byMonth.get(month) ?? { month, total: 0, count: 0 };
    current.total += toFiniteNumber(row.amount);
    current.count += 1;
    byMonth.set(month, current);
  }

  return Array.from(byMonth.values()).sort((left, right) => left.month.localeCompare(right.month));
};

const buildPassRates = (rows: AcademicGradeStorageRow[]): AdminAnalyticsPassRateRow[] => {
  const bySubject = new Map<
    string,
    { subject: string; total: number; passed: number; scoreSum: number }
  >();

  for (const row of rows) {
    const score = toFiniteNumber(row.score);
    const current = bySubject.get(row.subject) ?? {
      subject: row.subject,
      total: 0,
      passed: 0,
      scoreSum: 0,
    };
    current.total += 1;
    current.scoreSum += score;
    if (score >= 60) {
      current.passed += 1;
    }
    bySubject.set(row.subject, current);
  }

  return Array.from(bySubject.values())
    .map((row) => ({
      subject: row.subject,
      total: row.total,
      passed: row.passed,
      pass_rate: row.total > 0 ? roundToOneDecimal((row.passed / row.total) * 100) : 0,
      avg_score: row.total > 0 ? roundToOneDecimal(row.scoreSum / row.total) : 0,
    }))
    .sort(
      (left, right) =>
        right.pass_rate - left.pass_rate || left.subject.localeCompare(right.subject),
    );
};

const buildAssignmentStats = (rows: AssignmentStorageRow[]): AdminAnalyticsAssignmentStats => {
  const todayKey = new Date().toISOString().slice(0, 10);
  const stats: AdminAnalyticsAssignmentStats = {
    total_assignments: rows.length,
    submitted: 0,
    overdue: 0,
    pending: 0,
  };

  for (const row of rows) {
    const hasSubmission = toFiniteNumber(row.submission_count) > 0;
    if (hasSubmission) {
      stats.submitted += 1;
      continue;
    }

    if (row.status !== "active") {
      continue;
    }

    const dueKey = getDateKey(row.due_date);
    if (dueKey && dueKey < todayKey) {
      stats.overdue += 1;
    } else {
      stats.pending += 1;
    }
  }

  return stats;
};

router.post(
  "/events",
  validate(analyticsEventSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const event = await recordAnalyticsEvent({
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
  catchAsync(async (req: AuthRequest, res: Response<AdminAnalyticsOverviewResponse>) => {
    const schoolId = requireAdminAnalyticsSchoolId(req);
    const period = parsePeriod(typeof req.query.period === "string" ? req.query.period : undefined);
    const offset = dateOffset(period);

    const attendance = mapCountRows(
      await qAll<AdminAnalyticsAttendanceRow & CountStorageRow>(
        `SELECT status, COUNT(*) as count
             FROM attendance
            WHERE school_id = ? AND date >= ?
            GROUP BY status`,
        [schoolId, offset],
      ),
    ) as AdminAnalyticsAttendanceRow[];

    const gradeDistribution = mapCountRows(
      await qAll<AdminAnalyticsGradeDistributionRow & CountStorageRow>(
        `SELECT grade, COUNT(*) as count
             FROM grades
            WHERE school_id = ?
            GROUP BY grade
            ORDER BY grade`,
        [schoolId],
      ),
    ) as AdminAnalyticsGradeDistributionRow[];

    const revenueRows = await qAll<AdminAnalyticsRevenueRow & CountStorageRow>(
      `SELECT status, COALESCE(SUM(amount), 0) as total, COUNT(*) as count
             FROM invoices
            WHERE school_id = ?
            GROUP BY status`,
      [schoolId],
    );
    const revenue = revenueRows.map((row) => ({
      ...row,
      total: toFiniteNumber(row.total),
      count: toFiniteNumber(row.count),
    })) as AdminAnalyticsRevenueRow[];

    const enrollmentTrend = groupCreatedAtByDate(
      await qAll<CreatedAtStorageRow>(
        `SELECT created_at
             FROM students
            WHERE school_id = ? AND created_at >= ?
            ORDER BY created_at`,
        [schoolId, offset],
      ),
    );

    const coursePopularityRows = await qAll<
      AdminAnalyticsCoursePopularityRow & { enrollment_count: NumericRowValue }
    >(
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
      [schoolId],
    );
    const coursePopularity = coursePopularityRows.map((row) => ({
      name: row.name,
      enrollment_count: toFiniteNumber(row.enrollment_count),
    })) as AdminAnalyticsCoursePopularityRow[];

    const data: AdminAnalyticsOverview = {
      attendance,
      grade_distribution: gradeDistribution,
      revenue,
      enrollment_trend: enrollmentTrend,
      course_popularity: coursePopularity,
      period,
    };

    res.json({ status: "success", data });
  }),
);

// GET /api/analytics/finance - revenue trend, invoice aging, collection rate
router.get(
  "/finance",
  restrictTo("admin"),
  validate(adminAnalyticsPeriodReadSchema),
  catchAsync(async (req: AuthRequest, res: Response<AdminAnalyticsFinanceResponse>) => {
    const schoolId = requireAdminAnalyticsSchoolId(req);
    const period = parsePeriod(typeof req.query.period === "string" ? req.query.period : undefined);
    const offset = dateOffset(period);

    const revenueTrend = buildRevenueTrend(
      await qAll<RevenueTrendStorageRow>(
        `SELECT status, amount, created_at
             FROM invoices
            WHERE school_id = ? AND created_at >= ?
            ORDER BY created_at`,
        [schoolId, offset],
      ),
    );

    const invoiceAging = buildInvoiceAging(
      await qAll<InvoiceAgingStorageRow>(
        `SELECT due_date, amount
             FROM invoices
            WHERE school_id = ? AND status != 'paid'`,
        [schoolId],
      ),
    );

    const collectionSummaryRow = await qGet<
      AdminAnalyticsCollectionSummary & {
        collected: NumericRowValue;
        outstanding: NumericRowValue;
        total: NumericRowValue;
        paid_count: NumericRowValue;
        total_count: NumericRowValue;
      }
    >(
      `SELECT
             COALESCE(SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END), 0) as collected,
             COALESCE(SUM(CASE WHEN status != 'paid' THEN amount ELSE 0 END), 0) as outstanding,
             COALESCE(SUM(amount), 0) as total,
             COUNT(CASE WHEN status = 'paid' THEN 1 END) as paid_count,
             COUNT(*) as total_count
             FROM invoices
            WHERE school_id = ?`,
      [schoolId],
    );
    const collectionSummary: AdminAnalyticsCollectionSummary = {
      collected: toFiniteNumber(collectionSummaryRow?.collected),
      outstanding: toFiniteNumber(collectionSummaryRow?.outstanding),
      total: toFiniteNumber(collectionSummaryRow?.total),
      paid_count: toFiniteNumber(collectionSummaryRow?.paid_count),
      total_count: toFiniteNumber(collectionSummaryRow?.total_count),
    };

    const outstandingRows = await qAll<
      AdminAnalyticsOutstandingStudentRow & {
        invoice_count: NumericRowValue;
        total_outstanding: NumericRowValue;
      }
    >(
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
      [schoolId],
    );
    const outstandingByStudent = outstandingRows.map((row) => ({
      ...row,
      invoice_count: toFiniteNumber(row.invoice_count),
      total_outstanding: toFiniteNumber(row.total_outstanding),
    })) as AdminAnalyticsOutstandingStudentRow[];

    const data: AdminAnalyticsFinance = {
      revenue_trend: revenueTrend,
      invoice_aging: invoiceAging,
      collection_summary: collectionSummary,
      outstanding_by_student: outstandingByStudent,
      period,
    };

    res.json({ status: "success", data });
  }),
);

// GET /api/analytics/students - enrollment, grades, attendance, at-risk
router.get(
  "/students",
  restrictTo("admin"),
  validate(adminAnalyticsPeriodReadSchema),
  catchAsync(async (req: AuthRequest, res: Response<AdminAnalyticsStudentsResponse>) => {
    const schoolId = requireAdminAnalyticsSchoolId(req);
    const period = parsePeriod(typeof req.query.period === "string" ? req.query.period : undefined);
    const offset = dateOffset(period);

    const enrollmentCurve = groupCreatedAtByDate(
      await qAll<CreatedAtStorageRow>(
        `SELECT created_at
             FROM students
            WHERE school_id = ? AND created_at >= ?
            ORDER BY created_at`,
        [schoolId, offset],
      ),
    );

    const gradeDistribution = mapCountRows(
      await qAll<AdminAnalyticsGradeDistributionRow & CountStorageRow>(
        `SELECT grade, COUNT(*) as count
             FROM grades
            WHERE school_id = ?
            GROUP BY grade
            ORDER BY grade`,
        [schoolId],
      ),
    ) as AdminAnalyticsGradeDistributionRow[];

    const subjectRows = await qAll<
      AdminAnalyticsSubjectAverageRow & { avg_score: NumericRowValue; count: NumericRowValue }
    >(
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
      [schoolId],
    );
    const subjectAverages = subjectRows.map((row) => ({
      subject: row.subject,
      avg_score: toFiniteNumber(row.avg_score),
      count: toFiniteNumber(row.count),
    })) as AdminAnalyticsSubjectAverageRow[];

    const attendanceSummary = mapCountRows(
      await qAll<AdminAnalyticsAttendanceRow & CountStorageRow>(
        `SELECT status, COUNT(*) as count
             FROM attendance
            WHERE school_id = ? AND date >= ?
            GROUP BY status`,
        [schoolId, offset],
      ),
    ) as AdminAnalyticsAttendanceRow[];

    const statusBreakdown = mapCountRows(
      await qAll<AdminAnalyticsStudentStatusRow & CountStorageRow>(
        `SELECT status, COUNT(*) as count
             FROM students
            WHERE school_id = ?
            GROUP BY status`,
        [schoolId],
      ),
    ) as AdminAnalyticsStudentStatusRow[];

    const atRiskStudents = buildAtRiskStudents(
      await qAll<AttendanceRiskStorageRow>(
        `SELECT a.student_id,
                  s.name,
                  s.grade,
                  a.status
             FROM attendance a
             LEFT JOIN students s
               ON s.id = a.student_id
              AND s.school_id = a.school_id
            WHERE a.school_id = ? AND a.date >= ?`,
        [schoolId, offset],
      ),
    );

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
  }),
);

// GET /api/analytics/staff - headcount, leave utilization, payroll, recruitment
router.get(
  "/staff",
  restrictTo("admin"),
  validate(adminAnalyticsPeriodReadSchema),
  catchAsync(async (req: AuthRequest, res: Response<AdminAnalyticsStaffResponse>) => {
    const schoolId = requireAdminAnalyticsSchoolId(req);
    const period = parsePeriod(typeof req.query.period === "string" ? req.query.period : undefined);
    const offset = dateOffset(period);

    const headcountByRole = mapCountRows(
      await qAll<AdminAnalyticsHeadcountByRoleRow & CountStorageRow>(
        `SELECT role, COUNT(*) as count
             FROM users
            WHERE school_id = ? AND role != 'student'
            GROUP BY role`,
        [schoolId],
      ),
    ) as AdminAnalyticsHeadcountByRoleRow[];

    const leaveByType = mapCountRows(
      await qAll<AdminAnalyticsLeaveByTypeRow & CountStorageRow>(
        `SELECT type as leave_type, status, COUNT(*) as count
             FROM leave_requests
            WHERE school_id = ? AND created_at >= ?
            GROUP BY type, status`,
        [schoolId, offset],
      ),
    ) as AdminAnalyticsLeaveByTypeRow[];

    const leaveApprovalRateRow = await qGet<
      AdminAnalyticsLeaveApprovalRate & {
        total: NumericRowValue;
        approved: NumericRowValue;
        pending: NumericRowValue;
        rejected: NumericRowValue;
      }
    >(
      `SELECT
             COUNT(*) as total,
             COALESCE(SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END), 0) as approved,
             COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) as pending,
             COALESCE(SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END), 0) as rejected
             FROM leave_requests
            WHERE school_id = ? AND created_at >= ?`,
      [schoolId, offset],
    );
    const leaveApprovalRate: AdminAnalyticsLeaveApprovalRate = {
      total: toFiniteNumber(leaveApprovalRateRow?.total),
      approved: toFiniteNumber(leaveApprovalRateRow?.approved),
      pending: toFiniteNumber(leaveApprovalRateRow?.pending),
      rejected: toFiniteNumber(leaveApprovalRateRow?.rejected),
    };

    const payrollTrend = buildPayrollTrend(
      await qAll<PayrollStorageRow>(
        `SELECT pay_date, amount
             FROM payroll
            WHERE school_id = ? AND pay_date >= ?
            ORDER BY pay_date`,
        [schoolId, offset],
      ),
    );

    const recruitmentPipeline = mapCountRows(
      await qAll<AdminAnalyticsRecruitmentPipelineRow & CountStorageRow>(
        `SELECT status, COUNT(*) as count
             FROM recruitment
            WHERE school_id = ?
            GROUP BY status`,
        [schoolId],
      ),
    ) as AdminAnalyticsRecruitmentPipelineRow[];

    const data: AdminAnalyticsStaff = {
      headcount_by_role: headcountByRole,
      leave_by_type: leaveByType,
      leave_approval_rate: leaveApprovalRate,
      payroll_trend: payrollTrend,
      recruitment_pipeline: recruitmentPipeline,
      period,
    };

    res.json({ status: "success", data });
  }),
);

// GET /api/analytics/academic - courses, pass rates, assignments, classes
router.get(
  "/academic",
  restrictTo("admin"),
  validate(adminAnalyticsAcademicReadSchema),
  catchAsync(async (req: AuthRequest, res: Response<AdminAnalyticsAcademicResponse>) => {
    const schoolId = requireAdminAnalyticsSchoolId(req);

    const coursePopularityRows = await qAll<
      AdminAnalyticsAcademicCoursePopularityRow & {
        active_enrollments: NumericRowValue;
        total_enrollments: NumericRowValue;
      }
    >(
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
      [schoolId],
    );
    const coursePopularity = coursePopularityRows.map((row) => ({
      id: row.id,
      name: row.name,
      active_enrollments: toFiniteNumber(row.active_enrollments),
      total_enrollments: toFiniteNumber(row.total_enrollments),
    })) as AdminAnalyticsAcademicCoursePopularityRow[];

    const passRates = buildPassRates(
      await qAll<AcademicGradeStorageRow>(
        `SELECT COALESCE(c.name, 'Unassigned Course') as subject,
                  g.score
             FROM grades g
             LEFT JOIN courses c
               ON c.id = g.course_id
              AND c.school_id = g.school_id
            WHERE g.school_id = ? AND g.score IS NOT NULL`,
        [schoolId],
      ),
    );

    const assignmentStats = buildAssignmentStats(
      await qAll<AssignmentStorageRow>(
        `SELECT
               a.id,
               a.status,
               a.due_date,
               COUNT(sub.id) as submission_count
               FROM assignments a
               LEFT JOIN submissions sub
                 ON sub.assignment_id = a.id
                AND sub.school_id = a.school_id
              WHERE a.school_id = ?
              GROUP BY a.id, a.status, a.due_date`,
        [schoolId],
      ),
    );

    const gradeDistribution = mapCountRows(
      await qAll<AdminAnalyticsGradeDistributionRow & CountStorageRow>(
        `SELECT grade, COUNT(*) as count
             FROM grades
            WHERE school_id = ?
            GROUP BY grade
            ORDER BY grade`,
        [schoolId],
      ),
    ) as AdminAnalyticsGradeDistributionRow[];

    const classesByLevelRows = await qAll<
      AdminAnalyticsClassesByLevelRow & { count: NumericRowValue }
    >(
      `SELECT COALESCE(c.name, 'Unassigned Course') as level,
                  COUNT(cl.id) as count
             FROM classes cl
             LEFT JOIN courses c
               ON c.id = cl.course_id
              AND c.school_id = cl.school_id
            WHERE cl.school_id = ?
            GROUP BY COALESCE(c.name, 'Unassigned Course')
            ORDER BY count DESC, level ASC`,
      [schoolId],
    );
    const classesByLevel = classesByLevelRows.map((row) => ({
      level: row.level,
      count: toFiniteNumber(row.count),
    })) as AdminAnalyticsClassesByLevelRow[];

    const data: AdminAnalyticsAcademic = {
      course_popularity: coursePopularity,
      pass_rates: passRates,
      assignment_stats: assignmentStats,
      grade_distribution: gradeDistribution,
      classes_by_level: classesByLevel,
    };

    res.json({ status: "success", data });
  }),
);

export default router;
