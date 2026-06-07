import { Response, Router } from "express";
import db from "../db";
import { AuthRequest, protect } from "../middleware/auth";
import type { CountRow, TotalRow } from "../types/db-rows";
import { catchAsync } from "../utils/error-handler";

const router = Router();
router.use(protect);

// Dashboard metrics aggregation
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sid = req.user.school_id;

    const totalStudents = (
      db
        .prepare("SELECT COUNT(*) as count FROM students WHERE school_id = ?")
        .get(sid) as CountRow
    ).count;
    const totalTeachers = (
      db
        .prepare(
          "SELECT COUNT(*) as count FROM users WHERE school_id = ? AND role = 'teacher'",
        )
        .get(sid) as CountRow
    ).count;
    const totalCourses = (
      db
        .prepare("SELECT COUNT(*) as count FROM courses WHERE school_id = ?")
        .get(sid) as CountRow
    ).count;
    const totalClasses = (
      db
        .prepare("SELECT COUNT(*) as count FROM classes WHERE school_id = ?")
        .get(sid) as CountRow
    ).count;

    const pendingLeave = (
      db
        .prepare(
          "SELECT COUNT(*) as count FROM leave_requests WHERE school_id = ? AND status = 'pending'",
        )
        .get(sid) as CountRow
    ).count;
    const pendingApplications = (
      db
        .prepare(
          "SELECT COUNT(*) as count FROM applications WHERE school_id = ? AND status = 'submitted'",
        )
        .get(sid) as CountRow
    ).count;

    const revenue = (
      db
        .prepare(
          "SELECT COALESCE(SUM(amount), 0) as total FROM invoices WHERE school_id = ? AND status = 'paid'",
        )
        .get(sid) as TotalRow
    ).total;
    const pendingInvoices = (
      db
        .prepare(
          "SELECT COALESCE(SUM(amount), 0) as total FROM invoices WHERE school_id = ? AND status = 'pending'",
        )
        .get(sid) as TotalRow
    ).total;

    const attendanceToday = db
      .prepare(
        "SELECT status, COUNT(*) as count FROM attendance WHERE school_id = ? AND date = date('now') GROUP BY status",
      )
      .all(sid);

    const recentAnnouncements = db
      .prepare(
        "SELECT id, title, created_at FROM announcements WHERE school_id = ? ORDER BY created_at DESC LIMIT 5",
      )
      .all(sid);

    res.json({
      status: "success",
      data: {
        students: totalStudents,
        teachers: totalTeachers,
        courses: totalCourses,
        classes: totalClasses,
        pending_leave: pendingLeave,
        pending_applications: pendingApplications,
        revenue,
        pending_invoices: pendingInvoices,
        attendance_today: attendanceToday,
        recent_announcements: recentAnnouncements,
      },
    });
  }),
);

export default router;
