import { type Response, Router } from "express";
import type {
  AdminDashboardOverview,
  AdminDashboardRecentActivity,
  AdminDashboardStudentTrend,
} from "../../shared/admin-dashboard-overview";
import { qAll, qGet } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { adminDashboardOverviewReadSchema } from "../validations";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

interface NumericRow {
  count?: number | string | null;
  c?: number | string | null;
  total?: number | string | null;
  t?: number | string | null;
}

interface DashboardCounts {
  userCount: number;
  studentCount: number;
  courseCount: number;
  revenue: number;
  pendingRevenue: number;
}

interface DashboardGrowth {
  userGrowth: number;
  revenueGrowth: number;
  studentTrend: AdminDashboardStudentTrend;
}

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School context is required", 403);
  }
  return req.user.school_id;
}

function toNumber(value: number | string | null | undefined, label: string): number {
  const numericValue = Number(value ?? 0);
  if (!Number.isFinite(numericValue)) {
    throw new AppError(`${label} is invalid`, 422);
  }
  return numericValue;
}

async function readNumericValue(
  sql: string,
  params: readonly unknown[],
  column: keyof NumericRow,
  label: string,
): Promise<number> {
  const row = await qGet<NumericRow>(sql, [...params]);
  return toNumber(row?.[column], label);
}

function dateDaysAgo(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().split("T")[0];
}

function calculateGrowth(current: number, previous: number): number {
  if (previous > 0) {
    return Math.round(((current - previous) / previous) * 100);
  }
  return current > 0 ? 100 : 0;
}

function calculateRevenueGrowth(current: number, previous: number): number {
  if (previous > 0) {
    return Number.parseFloat((((current - previous) / previous) * 100).toFixed(1));
  }
  return current > 0 ? 100 : 0;
}

function getStudentTrend(current: number, previous: number): AdminDashboardStudentTrend {
  if (current > previous) {
    return "Growing";
  }
  return current === previous ? "Steady" : "Declining";
}

async function readDashboardCounts(sid: string): Promise<DashboardCounts> {
  const userCount = await readNumericValue(
    "SELECT COUNT(*) as count FROM users WHERE school_id = ?",
    [sid],
    "count",
    "Dashboard user count",
  );
  const studentCount = await readNumericValue(
    "SELECT COUNT(*) as count FROM students WHERE school_id = ?",
    [sid],
    "count",
    "Dashboard student count",
  );
  const revenue = await readNumericValue(
    "SELECT COALESCE(SUM(amount), 0) as total FROM invoices WHERE school_id = ? AND status = 'paid'",
    [sid],
    "total",
    "Dashboard paid revenue",
  );
  const pendingRevenue = await readNumericValue(
    "SELECT COALESCE(SUM(amount), 0) as total FROM invoices WHERE school_id = ? AND status = 'pending'",
    [sid],
    "total",
    "Dashboard pending revenue",
  );
  const courseCount = await readNumericValue(
    "SELECT COUNT(*) as count FROM courses WHERE school_id = ?",
    [sid],
    "count",
    "Dashboard course count",
  );

  return { userCount, studentCount, courseCount, revenue, pendingRevenue };
}

async function readRecentActivity(sid: string): Promise<AdminDashboardRecentActivity[]> {
  return qAll<AdminDashboardRecentActivity>(
    `
      SELECT
        a.id,
        a.user_id,
        a.action,
        a.entity_type,
        a.entity_id,
        a.details,
        a.school_id,
        a.created_at,
        u.name as user_name
      FROM audit_logs a
      LEFT JOIN users u ON a.user_id = u.id
      WHERE a.school_id = ?
      ORDER BY a.created_at DESC
      LIMIT 5
      `,
    [sid],
  );
}

async function readDashboardGrowth(sid: string): Promise<DashboardGrowth> {
  const thirtyDaysAgo = dateDaysAgo(30);
  const sixtyDaysAgo = dateDaysAgo(60);
  const usersThisPeriod = await readNumericValue(
    "SELECT COUNT(*) as c FROM users WHERE school_id = ? AND created_at >= ?",
    [sid, thirtyDaysAgo],
    "c",
    "Dashboard current user count",
  );
  const usersPrevPeriod = await readNumericValue(
    "SELECT COUNT(*) as c FROM users WHERE school_id = ? AND created_at >= ? AND created_at < ?",
    [sid, sixtyDaysAgo, thirtyDaysAgo],
    "c",
    "Dashboard previous user count",
  );
  const revenueThisPeriod = await readNumericValue(
    "SELECT COALESCE(SUM(amount), 0) as t FROM invoices WHERE school_id = ? AND status = 'paid' AND created_at >= ?",
    [sid, thirtyDaysAgo],
    "t",
    "Dashboard current revenue",
  );
  const revenuePrevPeriod = await readNumericValue(
    "SELECT COALESCE(SUM(amount), 0) as t FROM invoices WHERE school_id = ? AND status = 'paid' AND created_at >= ? AND created_at < ?",
    [sid, sixtyDaysAgo, thirtyDaysAgo],
    "t",
    "Dashboard previous revenue",
  );
  const studentsThisPeriod = await readNumericValue(
    "SELECT COUNT(*) as c FROM students WHERE school_id = ? AND created_at >= ?",
    [sid, thirtyDaysAgo],
    "c",
    "Dashboard current student count",
  );
  const studentsPrevPeriod = await readNumericValue(
    "SELECT COUNT(*) as c FROM students WHERE school_id = ? AND created_at >= ? AND created_at < ?",
    [sid, sixtyDaysAgo, thirtyDaysAgo],
    "c",
    "Dashboard previous student count",
  );

  return {
    userGrowth: calculateGrowth(usersThisPeriod, usersPrevPeriod),
    revenueGrowth: calculateRevenueGrowth(revenueThisPeriod, revenuePrevPeriod),
    studentTrend: getStudentTrend(studentsThisPeriod, studentsPrevPeriod),
  };
}

async function buildDashboardOverview(sid: string): Promise<AdminDashboardOverview> {
  const counts = await readDashboardCounts(sid);
  const growth = await readDashboardGrowth(sid);

  return {
    active_users: counts.userCount,
    total_students: counts.studentCount,
    total_courses: counts.courseCount,
    revenue: counts.revenue,
    pending_revenue: counts.pendingRevenue,
    system_status: "Optimal",
    recent_activity: await readRecentActivity(sid),
    user_growth: growth.userGrowth,
    revenue_growth: growth.revenueGrowth,
    student_trend: growth.studentTrend,
  };
}

router.get(
  "/",
  validate(adminDashboardOverviewReadSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await buildDashboardOverview(requireSchoolId(req));
    res.json({ status: "success", data });
  }),
);

export default router;
