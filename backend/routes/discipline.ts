import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminDisciplineCategoryCount,
  AdminDisciplineCreatePayload,
  AdminDisciplineRecord,
  AdminDisciplineUpdatePayload,
} from "../../shared/admin-discipline";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import type { CountRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  adminDisciplineCreateSchema,
  adminDisciplineIdSchema,
  adminDisciplineListSchema,
  adminDisciplineStatsSchema,
  adminDisciplineUpdateSchema,
} from "../validations";

const DISCIPLINE_COLUMNS = `
  dr.id,
  dr.student_id,
  dr.incident_type,
  dr.category,
  dr.title,
  dr.description,
  dr.action_taken,
  dr.reported_by,
  reporter.name AS reporter_name,
  dr.date,
  dr.parent_notified,
  dr.status,
  dr.school_id,
  dr.created_at,
  dr.updated_at,
  s.name AS student_name,
  s.id AS student_number,
  s.grade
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

function normalizeOptionalText(value: string | undefined) {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function getDisciplineRecord(id: string, schoolId: string) {
  return db
    .prepare(
      `SELECT ${DISCIPLINE_COLUMNS}
       FROM discipline_records dr
       INNER JOIN students s
         ON s.id = dr.student_id
        AND s.school_id = dr.school_id
       LEFT JOIN users reporter
         ON reporter.id = dr.reported_by
        AND reporter.school_id = dr.school_id
       WHERE dr.id = ? AND dr.school_id = ?`,
    )
    .get(id, schoolId) as AdminDisciplineRecord | undefined;
}

function assertStudentBelongsToSchool(studentId: string, schoolId: string) {
  const student = db
    .prepare("SELECT id FROM students WHERE id = ? AND school_id = ?")
    .get(studentId, schoolId) as { id: string } | undefined;
  if (!student) {
    throw new AppError("Student not found", 404);
  }
}

function assertReporterBelongsToSchool(reporterId: string, schoolId: string) {
  const reporter = db
    .prepare("SELECT id FROM users WHERE id = ? AND school_id = ?")
    .get(reporterId, schoolId) as { id: string } | undefined;
  if (!reporter) {
    throw new AppError("Reporter not found", 404);
  }
}

router.get(
  "/",
  validate(adminDisciplineListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const studentId =
      typeof req.query.student_id === "string" ? req.query.student_id : "";
    const category =
      typeof req.query.category === "string" ? req.query.category : "";
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const incidentType =
      typeof req.query.incident_type === "string"
        ? req.query.incident_type
        : "";

    let sql = `SELECT ${DISCIPLINE_COLUMNS}
               FROM discipline_records dr
               INNER JOIN students s
                 ON s.id = dr.student_id
                AND s.school_id = dr.school_id
               LEFT JOIN users reporter
                 ON reporter.id = dr.reported_by
                AND reporter.school_id = dr.school_id
               WHERE dr.school_id = ?`;
    const params: string[] = [schoolId];

    if (studentId) {
      assertStudentBelongsToSchool(studentId, schoolId);
      sql += " AND dr.student_id = ?";
      params.push(studentId);
    }
    if (category) {
      sql += " AND dr.category = ?";
      params.push(category);
    }
    if (status) {
      sql += " AND dr.status = ?";
      params.push(status);
    }
    if (incidentType) {
      sql += " AND dr.incident_type = ?";
      params.push(incidentType);
    }

    sql += " ORDER BY dr.date DESC, dr.created_at DESC";
    const records = db.prepare(sql).all(...params) as AdminDisciplineRecord[];
    res.json({ status: "success", data: records });
  }),
);

router.get(
  "/stats/summary",
  validate(adminDisciplineStatsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const total = db
      .prepare(
        "SELECT COUNT(*) as count FROM discipline_records WHERE school_id = ?",
      )
      .get(schoolId) as CountRow;
    const open = db
      .prepare(
        "SELECT COUNT(*) as count FROM discipline_records WHERE school_id = ? AND status = 'open'",
      )
      .get(schoolId) as CountRow;
    const thisMonth = db
      .prepare(
        "SELECT COUNT(*) as count FROM discipline_records WHERE school_id = ? AND date >= date('now', 'start of month')",
      )
      .get(schoolId) as CountRow;
    const byCategory = db
      .prepare(
        "SELECT category, COUNT(*) as count FROM discipline_records WHERE school_id = ? GROUP BY category",
      )
      .all(schoolId) as AdminDisciplineCategoryCount[];

    res.json({
      status: "success",
      data: {
        total: total.count,
        open: open.count,
        this_month: thisMonth.count,
        by_category: byCategory,
      },
    });
  }),
);

router.get(
  "/:id",
  validate(adminDisciplineIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const record = getDisciplineRecord(req.params.id, schoolId);
    if (!record) {
      throw new AppError("Discipline record not found", 404);
    }
    res.json({ status: "success", data: record });
  }),
);

router.post(
  "/",
  validate(adminDisciplineCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const {
      student_id,
      incident_type,
      category,
      title,
      description,
      action_taken,
      reported_by,
      date,
      parent_notified,
      status,
    } = req.body as AdminDisciplineCreatePayload;
    const reporterId = reported_by ?? req.user.id;

    assertStudentBelongsToSchool(student_id, schoolId);
    assertReporterBelongsToSchool(reporterId, schoolId);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO discipline_records (
         id,
         student_id,
         incident_type,
         category,
         title,
         description,
         action_taken,
         reported_by,
         date,
         parent_notified,
         status,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      student_id,
      incident_type ?? "minor",
      category ?? "behavioral",
      title.trim(),
      normalizeOptionalText(description),
      normalizeOptionalText(action_taken),
      reporterId,
      date ?? new Date().toISOString().split("T")[0],
      parent_notified ? 1 : 0,
      status ?? "open",
      schoolId,
    );

    const record = getDisciplineRecord(id, schoolId);
    if (!record) {
      throw new AppError("Discipline record could not be loaded", 500);
    }
    res.status(201).json({ status: "success", data: record });
  }),
);

router.put(
  "/:id",
  validate(adminDisciplineUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getDisciplineRecord(req.params.id, schoolId);
    if (!existing) {
      throw new AppError("Discipline record not found", 404);
    }

    const body = req.body as Omit<AdminDisciplineUpdatePayload, "id">;
    const studentId = body.student_id ?? existing.student_id;
    const reporterId = body.reported_by ?? existing.reported_by;
    if (body.student_id !== undefined) {
      assertStudentBelongsToSchool(body.student_id, schoolId);
    }
    if (body.reported_by !== undefined) {
      assertReporterBelongsToSchool(body.reported_by, schoolId);
    }

    db.prepare(
      `UPDATE discipline_records
       SET student_id = ?,
           incident_type = ?,
           category = ?,
           title = ?,
           description = ?,
           action_taken = ?,
           reported_by = ?,
           date = ?,
           parent_notified = ?,
           status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      studentId,
      body.incident_type ?? existing.incident_type,
      body.category ?? existing.category,
      body.title === undefined ? existing.title : body.title.trim(),
      body.description === undefined
        ? existing.description
        : normalizeOptionalText(body.description),
      body.action_taken === undefined
        ? existing.action_taken
        : normalizeOptionalText(body.action_taken),
      reporterId,
      body.date ?? existing.date,
      body.parent_notified === undefined
        ? existing.parent_notified
        : body.parent_notified
          ? 1
          : 0,
      body.status ?? existing.status,
      req.params.id,
      schoolId,
    );

    const updated = getDisciplineRecord(req.params.id, schoolId);
    if (!updated) {
      throw new AppError("Discipline record could not be loaded", 500);
    }
    res.json({ status: "success", data: updated });
  }),
);

router.delete(
  "/:id",
  validate(adminDisciplineIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getDisciplineRecord(req.params.id, schoolId);
    if (!existing) {
      throw new AppError("Discipline record not found", 404);
    }

    db.prepare(
      "DELETE FROM discipline_records WHERE id = ? AND school_id = ?",
    ).run(req.params.id, schoolId);
    res.json({
      status: "success",
      data: { id: req.params.id, student_id: existing.student_id },
    });
  }),
);

export default router;
