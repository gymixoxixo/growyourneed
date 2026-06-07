import { Response, Router } from "express";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import type {
  AdminDashboardOverview,
  AdminDashboardRecentActivity,
  AdminDashboardStudentTrend,
} from "../../shared/admin-dashboard-overview";
import type { CountCRow, CountRow, SumTRow, TotalRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import { adminDashboardOverviewReadSchema } from "../validations";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School context is required", 403);
  }
  return req.user.school_id;
}

router.get(
  "/",
  validate(adminDashboardOverviewReadSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sid = requireSchoolId(req);
    const userCount = (
      db
        .prepare("SELECT COUNT(*) as count FROM users WHERE school_id = ?")
        .get(sid) as CountRow
    ).count;
    const studentCount = (
      db
        .prepare("SELECT COUNT(*) as count FROM students WHERE school_id = ?")
        .get(sid) as CountRow
    ).count;
    const revenue = (
      db
        .prepare(
          "SELECT COALESCE(SUM(amount), 0) as total FROM invoices WHERE school_id = ? AND status = 'paid'",
        )
        .get(sid) as TotalRow
    ).total;
    const pendingRevenue = (
      db
        .prepare(
          "SELECT COALESCE(SUM(amount), 0) as total FROM invoices WHERE school_id = ? AND status = 'pending'",
        )
        .get(sid) as TotalRow
    ).total;
    const courseCount = (
      db
        .prepare("SELECT COUNT(*) as count FROM courses WHERE school_id = ?")
        .get(sid) as CountRow
    ).count;
    const recentLogs = db
      .prepare(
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
      )
      .all(sid) as AdminDashboardRecentActivity[];

    // Period-over-period: last 30 days vs previous 30 days
    const usersThisPeriod = (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM users WHERE school_id = ? AND created_at >= date('now', '-30 days')",
        )
        .get(sid) as CountCRow
    ).c;
    const usersPrevPeriod = (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM users WHERE school_id = ? AND created_at >= date('now', '-60 days') AND created_at < date('now', '-30 days')",
        )
        .get(sid) as CountCRow
    ).c;
    const userGrowth =
      usersPrevPeriod > 0
        ? Math.round(
            ((usersThisPeriod - usersPrevPeriod) / usersPrevPeriod) * 100,
          )
        : usersThisPeriod > 0
          ? 100
          : 0;

    const revenueThisPeriod = (
      db
        .prepare(
          "SELECT COALESCE(SUM(amount), 0) as t FROM invoices WHERE school_id = ? AND status = 'paid' AND created_at >= date('now', '-30 days')",
        )
        .get(sid) as SumTRow
    ).t;
    const revenuePrevPeriod = (
      db
        .prepare(
          "SELECT COALESCE(SUM(amount), 0) as t FROM invoices WHERE school_id = ? AND status = 'paid' AND created_at >= date('now', '-60 days') AND created_at < date('now', '-30 days')",
        )
        .get(sid) as SumTRow
    ).t;
    const revenueGrowth =
      revenuePrevPeriod > 0
        ? parseFloat(
            (
              ((revenueThisPeriod - revenuePrevPeriod) / revenuePrevPeriod) *
              100
            ).toFixed(1),
          )
        : revenueThisPeriod > 0
          ? 100
          : 0;

    const studentsThisPeriod = (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM students WHERE school_id = ? AND created_at >= date('now', '-30 days')",
        )
        .get(sid) as CountCRow
    ).c;
    const studentsPrevPeriod = (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM students WHERE school_id = ? AND created_at >= date('now', '-60 days') AND created_at < date('now', '-30 days')",
        )
        .get(sid) as CountCRow
    ).c;
    const studentTrend: AdminDashboardStudentTrend =
      studentsThisPeriod > studentsPrevPeriod
        ? "Growing"
        : studentsThisPeriod === studentsPrevPeriod
          ? "Steady"
          : "Declining";

    const data: AdminDashboardOverview = {
      active_users: userCount,
      total_students: studentCount,
      total_courses: courseCount,
      revenue,
      pending_revenue: pendingRevenue,
      system_status: "Optimal",
      recent_activity: recentLogs,
      user_growth: userGrowth,
      revenue_growth: revenueGrowth,
      student_trend: studentTrend,
    };

    res.json({
      status: "success",
      data,
    });
  }),
);

export default router;
