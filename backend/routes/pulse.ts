import { type Response, Router } from "express";
import { qGet } from "../db-query";
import { type AuthRequest, protect } from "../middleware/auth";
import type { AvgRow, CountCRow, CountRow, SumTRow } from "../types/db-rows";
import { catchAsync } from "../utils/error-handler";

const router = Router();
router.use(protect);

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

type QueryParam = string | number | null;
type PulseTrend = PulseResponse["trend"];

interface PulseInputs {
  totalAttendance: number;
  presentAttendance: number;
  totalInvoiced: number;
  paidAmount: number;
  avgGrade: number | null;
  totalStudents: number;
  activeStudents: number;
  totalAssignments: number;
  completedAssignments: number;
  staffCount: number;
  courseCount: number;
  recentAttendance: number;
  priorAttendance: number;
}

const PULSE_SQL = {
  totalAttendance: "SELECT COUNT(*) as count FROM attendance WHERE school_id = ?",
  presentAttendance:
    "SELECT COUNT(*) as count FROM attendance WHERE school_id = ? AND status = 'present'",
  totalInvoiced: "SELECT COALESCE(SUM(amount), 0) as t FROM invoices WHERE school_id = ?",
  paidAmount:
    "SELECT COALESCE(SUM(amount), 0) as t FROM invoices WHERE school_id = ? AND status = 'paid'",
  avgGrade:
    "SELECT AVG(CAST(score AS REAL)) as avg FROM grades WHERE school_id = ? AND score IS NOT NULL",
  totalStudents: "SELECT COUNT(*) as count FROM students WHERE school_id = ?",
  activeStudents:
    "SELECT COUNT(*) as count FROM students WHERE school_id = ? AND status = 'active'",
  totalAssignments: "SELECT COUNT(*) as count FROM assignments WHERE school_id = ?",
  completedAssignments:
    "SELECT COUNT(*) as count FROM assignments WHERE school_id = ? AND status != 'pending'",
  staffCount:
    "SELECT COUNT(*) as count FROM users WHERE school_id = ? AND role IN ('teacher', 'staff')",
  courseCount: "SELECT COUNT(*) as count FROM courses WHERE school_id = ?",
  recentAttendance: "SELECT COUNT(*) as c FROM attendance WHERE school_id = ? AND date >= ?",
  priorAttendance:
    "SELECT COUNT(*) as c FROM attendance WHERE school_id = ? AND date >= ? AND date < ?",
} as const;

function gradeFromScore(score: number): PulseResponse["grade"] {
  if (score >= 95) return "A+";
  if (score >= 85) return "A";
  if (score >= 75) return "B+";
  if (score >= 65) return "B";
  if (score >= 50) return "C";
  if (score >= 35) return "D";
  return "F";
}

function getUtcDateBoundary(daysAgo: number, now = new Date()): string {
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  date.setUTCDate(date.getUTCDate() - daysAgo);
  return date.toISOString().slice(0, 10);
}

async function readCount(sql: string, params: QueryParam[]): Promise<number> {
  const row = await qGet<CountRow>(sql, params);
  return Number(row?.count ?? 0);
}

async function readCountAlias(sql: string, params: QueryParam[]): Promise<number> {
  const row = await qGet<CountCRow>(sql, params);
  return Number(row?.c ?? 0);
}

async function readSum(sql: string, params: QueryParam[]): Promise<number> {
  const row = await qGet<SumTRow>(sql, params);
  return Number(row?.t ?? 0);
}

async function readAverage(sql: string, params: QueryParam[]): Promise<number | null> {
  const row = await qGet<AvgRow>(sql, params);
  return row?.avg === null || row?.avg === undefined ? null : Number(row.avg);
}

async function readPulseInputs(schoolId: QueryParam, now = new Date()): Promise<PulseInputs> {
  const thirtyDaysAgo = getUtcDateBoundary(30, now);
  const sixtyDaysAgo = getUtcDateBoundary(60, now);
  const [
    totalAttendance,
    presentAttendance,
    totalInvoiced,
    paidAmount,
    avgGrade,
    totalStudents,
    activeStudents,
    totalAssignments,
    completedAssignments,
    staffCount,
    courseCount,
    recentAttendance,
    priorAttendance,
  ] = await Promise.all([
    readCount(PULSE_SQL.totalAttendance, [schoolId]),
    readCount(PULSE_SQL.presentAttendance, [schoolId]),
    readSum(PULSE_SQL.totalInvoiced, [schoolId]),
    readSum(PULSE_SQL.paidAmount, [schoolId]),
    readAverage(PULSE_SQL.avgGrade, [schoolId]),
    readCount(PULSE_SQL.totalStudents, [schoolId]),
    readCount(PULSE_SQL.activeStudents, [schoolId]),
    readCount(PULSE_SQL.totalAssignments, [schoolId]),
    readCount(PULSE_SQL.completedAssignments, [schoolId]),
    readCount(PULSE_SQL.staffCount, [schoolId]),
    readCount(PULSE_SQL.courseCount, [schoolId]),
    readCountAlias(PULSE_SQL.recentAttendance, [schoolId, thirtyDaysAgo]),
    readCountAlias(PULSE_SQL.priorAttendance, [schoolId, sixtyDaysAgo, thirtyDaysAgo]),
  ]);

  return {
    totalAttendance,
    presentAttendance,
    totalInvoiced,
    paidAmount,
    avgGrade,
    totalStudents,
    activeStudents,
    totalAssignments,
    completedAssignments,
    staffCount,
    courseCount,
    recentAttendance,
    priorAttendance,
  };
}

function percentage(numerator: number, denominator: number): number {
  return denominator > 0 ? Math.round((numerator / denominator) * 100) : 0;
}

function staffCoverageScore(staffCount: number, courseCount: number): number {
  if (courseCount > 0) return Math.min(Math.round((staffCount / courseCount) * 100), 100);
  return staffCount > 0 ? 100 : 0;
}

function trendFromAttendance(recentAttendance: number, priorAttendance: number): PulseTrend {
  if (recentAttendance > priorAttendance) return "up";
  if (recentAttendance < priorAttendance) return "down";
  return "stable";
}

function buildPulseMetrics(inputs: PulseInputs): PulseMetric[] {
  const gradeScore = inputs.avgGrade !== null ? Math.min(Math.round(inputs.avgGrade), 100) : 0;

  return [
    {
      key: "attendance",
      label: "Attendance Rate",
      score: percentage(inputs.presentAttendance, inputs.totalAttendance),
      weight: 25,
    },
    {
      key: "fees",
      label: "Fee Collection",
      score: percentage(inputs.paidAmount, inputs.totalInvoiced),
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
      score: percentage(inputs.activeStudents, inputs.totalStudents),
      weight: 15,
    },
    {
      key: "assignments",
      label: "Assignment Completion",
      score: percentage(inputs.completedAssignments, inputs.totalAssignments),
      weight: 10,
    },
    {
      key: "staffing",
      label: "Staff Coverage",
      score: staffCoverageScore(inputs.staffCount, inputs.courseCount),
      weight: 10,
    },
  ];
}

function compositeScore(metrics: PulseMetric[]): number {
  const totalWeight = metrics.reduce((sum, metric) => sum + metric.weight, 0);
  return Math.round(
    metrics.reduce((sum, metric) => sum + metric.score * metric.weight, 0) / totalWeight,
  );
}

async function getPulseResponse(schoolId: QueryParam): Promise<PulseResponse> {
  const inputs = await readPulseInputs(schoolId);
  const metrics = buildPulseMetrics(inputs);
  const score = compositeScore(metrics);

  return {
    score,
    grade: gradeFromScore(score),
    metrics,
    trend: trendFromAttendance(inputs.recentAttendance, inputs.priorAttendance),
    computed_at: new Date().toISOString(),
  };
}

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await getPulseResponse(req.user.school_id ?? null);
    res.json({ status: "success", data });
  }),
);

export default router;
