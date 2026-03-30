import { Response, Router } from "express";
import db from "../db";
import { AuthRequest, protect } from "../middleware/auth";
import type { CountRow } from "../types/db-rows";
import { catchAsync } from "../utils/error-handler";

const router = Router();
router.use(protect);

// Financial report
router.get(
  "/financial",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sid = req.user.school_id;
    const invoices = db
      .prepare(
        "SELECT status, COUNT(*) as count, COALESCE(SUM(amount), 0) as total FROM invoices WHERE school_id = ? GROUP BY status",
      )
      .all(sid);
    const payroll = db
      .prepare(
        "SELECT status, COUNT(*) as count, COALESCE(SUM(amount), 0) as total FROM payroll WHERE school_id = ? GROUP BY status",
      )
      .all(sid);
    const budget = db
      .prepare(
        "SELECT department, allocated, spent FROM budget WHERE school_id = ?",
      )
      .all(sid);
    res.json({ status: "success", data: { invoices, payroll, budget } });
  }),
);

// Academic report
router.get(
  "/academic",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sid = req.user.school_id;
    const gradeAvg = db
      .prepare(
        "SELECT c.name, AVG(CAST(g.grade AS REAL)) as avg_grade, COUNT(g.id) as count FROM grades g LEFT JOIN courses c ON g.course_id = c.id WHERE g.school_id = ? GROUP BY g.course_id",
      )
      .all(sid);
    const attendanceRate = db
      .prepare(
        "SELECT ROUND(100.0 * SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) / MAX(COUNT(*), 1), 1) as rate FROM attendance WHERE school_id = ?",
      )
      .get(sid);
    res.json({
      status: "success",
      data: { grade_averages: gradeAvg, attendance_rate: attendanceRate },
    });
  }),
);

// General report (overview for audit logs)
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const page =
      typeof req.query.page === "string" ? Number(req.query.page) : 1;
    const limit =
      typeof req.query.limit === "string" ? Number(req.query.limit) : 50;
    const offset = (page - 1) * limit;
    const data = db
      .prepare(
        "SELECT a.id, a.user_id, a.action, a.entity_type, a.entity_id, a.details, a.school_id, a.created_at, u.name as user_name FROM audit_logs a LEFT JOIN users u ON a.user_id = u.id WHERE a.school_id = ? ORDER BY a.created_at DESC LIMIT ? OFFSET ?",
      )
      .all(req.user.school_id, limit, offset);
    const total = (
      db
        .prepare("SELECT COUNT(*) as count FROM audit_logs WHERE school_id = ?")
        .get(req.user.school_id) as CountRow
    ).count;
    res.json({ status: "success", results: data.length, total, data });
  }),
);

export default router;
