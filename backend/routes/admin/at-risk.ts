import { Response, Router } from "express";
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
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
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
  count: number;
}

interface GradeAverageRow {
  avg_score: number | null;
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
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nextNullableText(value: string | undefined, fallback: string | null) {
  if (value === undefined) return fallback;
  return normalizeNullableText(value);
}

function assertStudentBelongsToSchool(studentId: string, schoolId: string) {
  const student = db
    .prepare("SELECT id FROM students WHERE id = ? AND school_id = ?")
    .get(studentId, schoolId) as { id: string } | undefined;
  if (!student) {
    throw new AppError("Student not found", 404);
  }
}

function getAtRiskFlagById(id: string, schoolId: string) {
  return db
    .prepare(
      `SELECT ${AT_RISK_WITH_STUDENT_COLUMNS}
       FROM at_risk_flags f
       INNER JOIN students s
         ON s.id = f.student_id
        AND s.school_id = f.school_id
       WHERE f.id = ? AND f.school_id = ?`,
    )
    .get(id, schoolId) as AdminAtRiskFlag | undefined;
}

router.get(
  "/",
  validate(atRiskListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const status =
      typeof req.query.status === "string"
        ? (req.query.status as AdminAtRiskStatus)
        : undefined;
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
    const flags = db.prepare(sql).all(...params) as AdminAtRiskFlag[];
    res.json({ status: "success", data: flags });
  }),
);

router.get(
  "/stats",
  validate(atRiskStatsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const rows = db
      .prepare(
        `SELECT risk_level, status, COUNT(*) AS count
         FROM at_risk_flags
         WHERE school_id = ?
         GROUP BY risk_level, status`,
      )
      .all(schoolId) as AtRiskStatsRow[];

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
      const count = Number(row.count);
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
    assertStudentBelongsToSchool(req.params.studentId, schoolId);
    const flags = db
      .prepare(
        `SELECT ${AT_RISK_COLUMNS}
         FROM at_risk_flags
         WHERE student_id = ? AND school_id = ?
         ORDER BY triggered_at DESC`,
      )
      .all(req.params.studentId, schoolId) as AdminAtRiskFlagBase[];

    const attendanceStats = db
      .prepare(
        `SELECT status, COUNT(*) AS count
         FROM attendance
         WHERE student_id = ? AND school_id = ?
         GROUP BY status`,
      )
      .all(req.params.studentId, schoolId) as AdminAtRiskAttendanceStat[];

    const gradeAvg = db
      .prepare(
        `SELECT AVG(score) AS avg_score
         FROM grades
         WHERE student_id = ? AND school_id = ?`,
      )
      .get(req.params.studentId, schoolId) as GradeAverageRow | undefined;

    res.json({
      status: "success",
      data: {
        flags,
        attendance_stats: attendanceStats,
        grade_average: gradeAvg?.avg_score ?? null,
      },
    });
  }),
);

router.post(
  "/",
  validate(atRiskCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { student_id, risk_level, factors, notes } =
      req.body as AdminAtRiskFlagCreatePayload;

    assertStudentBelongsToSchool(student_id, schoolId);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO at_risk_flags (
         id, student_id, risk_level, factors_json, status, notes, school_id
       )
       VALUES (?, ?, ?, ?, 'open', ?, ?)`,
    ).run(
      id,
      student_id,
      risk_level,
      JSON.stringify(factors ?? []),
      normalizeNullableText(notes) ?? null,
      schoolId,
    );

    const flag = getAtRiskFlagById(id, schoolId);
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
    const existing = db
      .prepare(
        `SELECT ${AT_RISK_COLUMNS}
         FROM at_risk_flags
         WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, schoolId) as AdminAtRiskFlagBase | undefined;
    if (!existing) throw new AppError("Flag not found", 404);

    const { status, notes, risk_level } = req.body as Omit<
      AdminAtRiskFlagUpdatePayload,
      "id"
    >;
    const nextStatus = status ?? existing.status;
    const resolvedAt =
      nextStatus === "resolved"
        ? existing.resolved_at ?? new Date().toISOString()
        : null;

    db.prepare(
      `UPDATE at_risk_flags SET
        status = ?,
        notes = ?,
        risk_level = ?,
        resolved_at = ?
       WHERE id = ? AND school_id = ?`,
    ).run(
      nextStatus,
      nextNullableText(notes, existing.notes),
      risk_level ?? existing.risk_level,
      resolvedAt,
      req.params.id,
      schoolId,
    );

    const flag = getAtRiskFlagById(req.params.id, schoolId);
    if (!flag) {
      throw new AppError("At-risk flag could not be loaded after update", 500);
    }
    res.json({ status: "success", data: flag });
  }),
);

export default router;
