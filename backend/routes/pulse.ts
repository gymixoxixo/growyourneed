import { Response, Router } from "express";
import db from "../db";
import { AuthRequest, protect } from "../middleware/auth";
import type { AvgRow, CountCRow, CountRow, SumTRow } from "../types/db-rows";
import { catchAsync } from "../utils/error-handler";

const router = Router();
router.use(protect);

// ── Types ──────────────────────────────────────────────────────────────────

interface PulseMetric {
  key: string;
  label: string;
  score: number;
  weight: number;
}

interface PulseResponse {
  score: number;
  grade: "A+" | "A" | "B+" | "B" | "C" | "D" | "F";
  metrics: PulseMetric[];
  trend: "up" | "down" | "stable";
  computed_at: string;
}

function gradeFromScore(
  score: number,
): "A+" | "A" | "B+" | "B" | "C" | "D" | "F" {
  if (score >= 95) return "A+";
  if (score >= 85) return "A";
  if (score >= 75) return "B+";
  if (score >= 65) return "B";
  if (score >= 50) return "C";
  if (score >= 35) return "D";
  return "F";
}

// ── GET /pulse ─────────────────────────────────────────────────────────────

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sid = req.user.school_id;

    // 1. Attendance rate (present / total) — weight 25
    const totalAttendance = (
      db
        .prepare("SELECT COUNT(*) as count FROM attendance WHERE school_id = ?")
        .get(sid) as CountRow
    ).count;
    const presentAttendance = (
      db
        .prepare(
          "SELECT COUNT(*) as count FROM attendance WHERE school_id = ? AND status = 'present'",
        )
        .get(sid) as CountRow
    ).count;
    const attendanceRate =
      totalAttendance > 0
        ? Math.round((presentAttendance / totalAttendance) * 100)
        : 0;

    // 2. Fee collection rate (paid / total invoiced) — weight 20
    const totalInvoiced = (
      db
        .prepare(
          "SELECT COALESCE(SUM(amount), 0) as t FROM invoices WHERE school_id = ?",
        )
        .get(sid) as SumTRow
    ).t;
    const paidAmount = (
      db
        .prepare(
          "SELECT COALESCE(SUM(amount), 0) as t FROM invoices WHERE school_id = ? AND status = 'paid'",
        )
        .get(sid) as SumTRow
    ).t;
    const feeRate =
      totalInvoiced > 0 ? Math.round((paidAmount / totalInvoiced) * 100) : 0;

    // 3. Average grade score — weight 20
    const avgGrade = (
      db
        .prepare(
          "SELECT AVG(CAST(score AS REAL)) as avg FROM grades WHERE school_id = ? AND score IS NOT NULL",
        )
        .get(sid) as AvgRow
    ).avg;
    const gradeScore =
      avgGrade !== null ? Math.min(Math.round(avgGrade), 100) : 0;

    // 4. Active enrollment ratio (active students / total students) — weight 15
    const totalStudents = (
      db
        .prepare("SELECT COUNT(*) as count FROM students WHERE school_id = ?")
        .get(sid) as CountRow
    ).count;
    const activeStudents = (
      db
        .prepare(
          "SELECT COUNT(*) as count FROM students WHERE school_id = ? AND status = 'active'",
        )
        .get(sid) as CountRow
    ).count;
    const enrollmentRate =
      totalStudents > 0
        ? Math.round((activeStudents / totalStudents) * 100)
        : 0;

    // 5. Assignment completion (non-pending / total) — weight 10
    const totalAssignments = (
      db
        .prepare(
          "SELECT COUNT(*) as count FROM assignments WHERE school_id = ?",
        )
        .get(sid) as CountRow
    ).count;
    const completedAssignments = (
      db
        .prepare(
          "SELECT COUNT(*) as count FROM assignments WHERE school_id = ? AND status != 'pending'",
        )
        .get(sid) as CountRow
    ).count;
    const assignmentRate =
      totalAssignments > 0
        ? Math.round((completedAssignments / totalAssignments) * 100)
        : 0;

    // 6. Staff coverage (users with teacher/staff role / total courses) — weight 10
    const staffCount = (
      db
        .prepare(
          "SELECT COUNT(*) as count FROM users WHERE school_id = ? AND role IN ('teacher', 'staff')",
        )
        .get(sid) as CountRow
    ).count;
    const courseCount = (
      db
        .prepare("SELECT COUNT(*) as count FROM courses WHERE school_id = ?")
        .get(sid) as CountRow
    ).count;
    const staffScore =
      courseCount > 0
        ? Math.min(Math.round((staffCount / courseCount) * 100), 100)
        : staffCount > 0
          ? 100
          : 0;

    // ── Build metrics ────────────────────────────────────────────────────
    const metrics: PulseMetric[] = [
      {
        key: "attendance",
        label: "Attendance Rate",
        score: attendanceRate,
        weight: 25,
      },
      {
        key: "fees",
        label: "Fee Collection",
        score: feeRate,
        weight: 20,
      },
      {
        key: "grades",
        label: "Academic Performance",
        score: gradeScore,
        weight: 20,
      },
      {
        key: "enrollment",
        label: "Active Enrollment",
        score: enrollmentRate,
        weight: 15,
      },
      {
        key: "assignments",
        label: "Assignment Completion",
        score: assignmentRate,
        weight: 10,
      },
      {
        key: "staffing",
        label: "Staff Coverage",
        score: staffScore,
        weight: 10,
      },
    ];

    // Weighted composite score
    const totalWeight = metrics.reduce((s, m) => s + m.weight, 0);
    const compositeScore = Math.round(
      metrics.reduce((s, m) => s + m.score * m.weight, 0) / totalWeight,
    );

    // Trend: compare current 30d attendance vs prior 30d
    const recentAttendance = (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM attendance WHERE school_id = ? AND date >= date('now', '-30 days')",
        )
        .get(sid) as CountCRow
    ).c;
    const priorAttendance = (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM attendance WHERE school_id = ? AND date >= date('now', '-60 days') AND date < date('now', '-30 days')",
        )
        .get(sid) as CountCRow
    ).c;
    const trend: "up" | "down" | "stable" =
      recentAttendance > priorAttendance
        ? "up"
        : recentAttendance < priorAttendance
          ? "down"
          : "stable";

    const response: PulseResponse = {
      score: compositeScore,
      grade: gradeFromScore(compositeScore),
      metrics,
      trend,
      computed_at: new Date().toISOString(),
    };

    res.json({ status: "success", data: response });
  }),
);

export default router;
