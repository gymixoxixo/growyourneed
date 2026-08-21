import { type Response, Router } from "express";
import { qAll, qGet } from "../db-query";
import { type AuthRequest, protect } from "../middleware/auth";
import type { CountRow, TotalRow } from "../types/db-rows";
import { catchAsync } from "../utils/error-handler";

type QueryParam = string | number | null;

interface AttendanceMetricRow {
  status: string;
  count: number | string;
}

interface AttendanceMetric {
  status: string;
  count: number;
}

interface RecentAnnouncementRow {
  id: string;
  title: string;
  created_at: string;
}

interface DashboardMetricsData {
  students: number;
  teachers: number;
  courses: number;
  classes: number;
  pending_leave: number;
  pending_applications: number;
  revenue: number;
  pending_invoices: number;
  attendance_today: AttendanceMetric[];
  recent_announcements: RecentAnnouncementRow[];
}

const METRICS_SQL = {
  totalStudents: "SELECT COUNT(*) as count FROM students WHERE school_id = ?",
  totalTeachers: "SELECT COUNT(*) as count FROM users WHERE school_id = ? AND role = 'teacher'",
  totalCourses: "SELECT COUNT(*) as count FROM courses WHERE school_id = ?",
  totalClasses: "SELECT COUNT(*) as count FROM classes WHERE school_id = ?",
  pendingLeave:
    "SELECT COUNT(*) as count FROM leave_requests WHERE school_id = ? AND status = 'pending'",
  pendingApplications:
    "SELECT COUNT(*) as count FROM applications WHERE school_id = ? AND status = 'submitted'",
  revenue:
    "SELECT COALESCE(SUM(amount), 0) as total FROM invoices WHERE school_id = ? AND status = 'paid'",
  pendingInvoices:
    "SELECT COALESCE(SUM(amount), 0) as total FROM invoices WHERE school_id = ? AND status = 'pending'",
  attendanceToday:
    "SELECT status, COUNT(*) as count FROM attendance WHERE school_id = ? AND DATE(date) = CURRENT_DATE GROUP BY status",
  recentAnnouncements:
    "SELECT id, title, created_at FROM announcements WHERE school_id = ? ORDER BY created_at DESC LIMIT 5",
} as const;

async function readCount(sql: string, params: QueryParam[]): Promise<number> {
  const row = await qGet<CountRow>(sql, params);
  return Number(row?.count ?? 0);
}

async function readTotal(sql: string, params: QueryParam[]): Promise<number> {
  const row = await qGet<TotalRow>(sql, params);
  return Number(row?.total ?? 0);
}

async function readAttendanceToday(schoolId: QueryParam): Promise<AttendanceMetric[]> {
  const rows = await qAll<AttendanceMetricRow>(METRICS_SQL.attendanceToday, [schoolId]);
  return rows.map((row) => ({
    status: row.status,
    count: Number(row.count),
  }));
}

async function getDashboardMetrics(schoolId: QueryParam): Promise<DashboardMetricsData> {
  const [
    students,
    teachers,
    courses,
    classes,
    pendingLeave,
    pendingApplications,
    revenue,
    pendingInvoices,
    attendanceToday,
    recentAnnouncements,
  ] = await Promise.all([
    readCount(METRICS_SQL.totalStudents, [schoolId]),
    readCount(METRICS_SQL.totalTeachers, [schoolId]),
    readCount(METRICS_SQL.totalCourses, [schoolId]),
    readCount(METRICS_SQL.totalClasses, [schoolId]),
    readCount(METRICS_SQL.pendingLeave, [schoolId]),
    readCount(METRICS_SQL.pendingApplications, [schoolId]),
    readTotal(METRICS_SQL.revenue, [schoolId]),
    readTotal(METRICS_SQL.pendingInvoices, [schoolId]),
    readAttendanceToday(schoolId),
    qAll<RecentAnnouncementRow>(METRICS_SQL.recentAnnouncements, [schoolId]),
  ]);

  return {
    students,
    teachers,
    courses,
    classes,
    pending_leave: pendingLeave,
    pending_applications: pendingApplications,
    revenue,
    pending_invoices: pendingInvoices,
    attendance_today: attendanceToday,
    recent_announcements: recentAnnouncements,
  };
}

const router = Router();
router.use(protect);

// Dashboard metrics aggregation
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = req.user.school_id ?? null;
    const data = await getDashboardMetrics(schoolId);

    res.json({
      status: "success",
      data,
    });
  }),
);

export default router;
