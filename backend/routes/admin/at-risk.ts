import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminAtRiskAttendanceStat,
  AdminAtRiskFlag,
  AdminAtRiskFlagBase,
  AdminAtRiskFlagCreatePayload,
  AdminAtRiskFlagUpdatePayload,
  AdminAtRiskLevel,
  AdminAtRiskStats,
  AdminAtRiskStatus,
} from "../../../shared/admin-student-support";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  atRiskCreateSchema,
  atRiskListSchema,
  atRiskStatsSchema,
  atRiskStudentSchema,
  atRiskUpdateSchema,
} from "../../validations";

interface AtRiskStatsRow {
  risk_level: AdminAtRiskLevel;
  status: AdminAtRiskStatus;
  count: number | string;
}

interface DbAtRiskAttendanceStat {
  status: string;
  count: number | string;
}

interface GradeAverageRow {
  avg_score: number | string | null;
}

const AT_RISK_COLUMNS = `
  id, student_id, risk_level, factors_json, triggered_at, resolved_at, status,
  notes, school_id
`;

const AT_RISK_WITH_STUDENT_COLUMNS = `
  f.id, f.student_id, f.risk_level, f.factors_json, f.triggered_at,
  f.resolved_at, f.status, f.notes, f.school_id, s.name AS student_name,
  s.id AS student_number, s.grade
`;

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function normalizeNullableText(value: string | undefined) {
  if (value === undefined) return;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nextNullableText(value: string | undefined, fallback: string | null) {
  if (value === undefined) return fallback;
  return normalizeNullableText(value);
}

function toNumber(value: number | string | null | undefined) {
  const numericValue = Number(value ?? 0);
  return Number.isFinite(numericValue) ? numericValue : 0;
}

function toNullableNumber(value: number | string | null | undefined) {
  if (value === null || value === undefined) return null;
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : null;
}

function normalizeAttendanceStat(row: DbAtRiskAttendanceStat): AdminAtRiskAttendanceStat {
  return {
    status: row.status,
    count: toNumber(row.count),
  };
}

async function assertStudentBelongsToSchool(studentId: string, schoolId: string) {
  const student = await qGet<{ id: string }>(
    "SELECT id FROM students WHERE id = ? AND school_id = ?",
    [studentId, schoolId],
  );
  if (!student) {
    throw new AppError("Student not found", 404);
  }
}

function getAtRiskFlagById(id: string, schoolId: string) {
  return qGet<AdminAtRiskFlag>(
    `SELECT ${AT_RISK_WITH_STUDENT_COLUMNS}
     FROM at_risk_flags f
     INNER JOIN students s
       ON s.id = f.student_id
      AND s.school_id = f.school_id
     WHERE f.id = ? AND f.school_id = ?`,
    [id, schoolId],
  );
}

router.get(
  "/",
  validate(atRiskListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const status =
      typeof req.query.status === "string" ? (req.query.status as AdminAtRiskStatus) : undefined;
    const riskLevel =
      typeof req.query.risk_level === "string"
        ? (req.query.risk_level as AdminAtRiskLevel)
        : undefined;

    let sql = `SELECT ${AT_RISK_WITH_STUDENT_COLUMNS}
               FROM at_risk_flags f
               INNER JOIN students s
                 ON s.id = f.student_id
                AND s.school_id = f.school_id
               WHERE f.school_id = ?`;
    const params: string[] = [schoolId];
    if (status) {
      sql += " AND f.status = ?";
      params.push(status);
    }
    if (riskLevel) {
      sql += " AND f.risk_level = ?";
      params.push(riskLevel);
    }
    sql += `
      ORDER BY CASE f.risk_level
        WHEN 'critical' THEN 1
        WHEN 'high' THEN 2
        WHEN 'medium' THEN 3
        ELSE 4
      END, f.triggered_at DESC`;
    const flags = await qAll<AdminAtRiskFlag>(sql, params);
    res.json({ status: "success", data: flags });
  }),
);

router.get(
  "/stats",
  validate(atRiskStatsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const rows = await qAll<AtRiskStatsRow>(
      `SELECT risk_level, status, COUNT(*) AS count
       FROM at_risk_flags
       WHERE school_id = ?
       GROUP BY risk_level, status`,
      [schoolId],
    );

    const stats: AdminAtRiskStats = {
      total: 0,
      open: 0,
      resolved: 0,
      dismissed: 0,
      by_level: {
        low: 0,
        medium: 0,
        high: 0,
        critical: 0,
      },
    };

    for (const row of rows) {
      const count = toNumber(row.count);
      stats.total += count;
      stats.by_level[row.risk_level] += count;
      if (row.status === "open") stats.open += count;
      if (row.status === "resolved") stats.resolved += count;
      if (row.status === "dismissed") stats.dismissed += count;
    }

    res.json({ status: "success", data: stats });
  }),
);

router.get(
  "/student/:studentId",
  validate(atRiskStudentSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    await assertStudentBelongsToSchool(req.params.studentId, schoolId);
    const flags = await qAll<AdminAtRiskFlagBase>(
      `SELECT ${AT_RISK_COLUMNS}
       FROM at_risk_flags
       WHERE student_id = ? AND school_id = ?
       ORDER BY triggered_at DESC`,
      [req.params.studentId, schoolId],
    );

    const attendanceRows = await qAll<DbAtRiskAttendanceStat>(
      `SELECT status, COUNT(*) AS count
       FROM attendance
       WHERE student_id = ? AND school_id = ?
       GROUP BY status`,
      [req.params.studentId, schoolId],
    );

    const gradeAvg = await qGet<GradeAverageRow>(
      `SELECT AVG(score) AS avg_score
       FROM grades
       WHERE student_id = ? AND school_id = ?`,
      [req.params.studentId, schoolId],
    );

    res.json({
      status: "success",
      data: {
        flags,
        attendance_stats: attendanceRows.map(normalizeAttendanceStat),
        grade_average: toNullableNumber(gradeAvg?.avg_score),
      },
    });
  }),
);

router.post(
  "/",
  validate(atRiskCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { student_id, risk_level, factors, notes } = req.body as AdminAtRiskFlagCreatePayload;

    await assertStudentBelongsToSchool(student_id, schoolId);

    const id = uuidv4();
    await qRun(
      `INSERT INTO at_risk_flags (
         id, student_id, risk_level, factors_json, status, notes, school_id
       )
       VALUES (?, ?, ?, ?, 'open', ?, ?)`,
      [
        id,
        student_id,
        risk_level,
        JSON.stringify(factors ?? []),
        normalizeNullableText(notes) ?? null,
        schoolId,
      ],
    );

    const flag = await getAtRiskFlagById(id, schoolId);
    if (!flag) {
      throw new AppError("At-risk flag could not be loaded after create", 500);
    }
    res.status(201).json({ status: "success", data: flag });
  }),
);

router.patch(
  "/:id",
  validate(atRiskUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await qGet<AdminAtRiskFlagBase>(
      `SELECT ${AT_RISK_COLUMNS}
       FROM at_risk_flags
       WHERE id = ? AND school_id = ?`,
      [req.params.id, schoolId],
    );
    if (!existing) throw new AppError("Flag not found", 404);

    const { status, notes, risk_level } = req.body as Omit<AdminAtRiskFlagUpdatePayload, "id">;
    const nextStatus = status ?? existing.status;
    const resolvedAt =
      nextStatus === "resolved" ? (existing.resolved_at ?? new Date().toISOString()) : null;

    await qRun(
      `UPDATE at_risk_flags SET
        status = ?,
        notes = ?,
        risk_level = ?,
        resolved_at = ?
       WHERE id = ? AND school_id = ?`,
      [
        nextStatus,
        nextNullableText(notes, existing.notes),
        risk_level ?? existing.risk_level,
        resolvedAt,
        req.params.id,
        schoolId,
      ],
    );

    const flag = await getAtRiskFlagById(req.params.id, schoolId);
    if (!flag) {
      throw new AppError("At-risk flag could not be loaded after update", 500);
    }
    res.json({ status: "success", data: flag });
  }),
);

export default router;
