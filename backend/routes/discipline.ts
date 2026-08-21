import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminDisciplineCategoryCount,
  AdminDisciplineCreatePayload,
  AdminDisciplineRecord,
  AdminDisciplineUpdatePayload,
} from "../../shared/admin-discipline";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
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

type NumericValue = number | string;

interface CountRow {
  count: NumericValue;
}

interface IdRow {
  id: string;
}

interface DbDisciplineRecord extends Omit<AdminDisciplineRecord, "parent_notified"> {
  parent_notified: NumericValue;
}

interface DbDisciplineCategoryCount extends Omit<AdminDisciplineCategoryCount, "count"> {
  count: NumericValue;
}

type DisciplineUpdateBody = Omit<AdminDisciplineUpdatePayload, "id">;

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function toNumber(value: NumericValue | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function normalizeDisciplineRecord(row: DbDisciplineRecord): AdminDisciplineRecord {
  return {
    ...row,
    parent_notified: toNumber(row.parent_notified),
  };
}

function normalizeCategoryCount(row: DbDisciplineCategoryCount): AdminDisciplineCategoryCount {
  return {
    category: row.category,
    count: toNumber(row.count),
  };
}

function normalizeOptionalText(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function optionalTextOrExisting(value: string | undefined, existing: string | null): string | null {
  return value === undefined ? existing : normalizeOptionalText(value);
}

function parentNotifiedValue(value: boolean | undefined, existing: number): number {
  if (value === undefined) return existing;
  return value ? 1 : 0;
}

async function getDisciplineRecord(
  id: string,
  schoolId: string,
): Promise<AdminDisciplineRecord | undefined> {
  const row = await qGet<DbDisciplineRecord>(
    `SELECT ${DISCIPLINE_COLUMNS}
     FROM discipline_records dr
     INNER JOIN students s
       ON s.id = dr.student_id
      AND s.school_id = dr.school_id
     LEFT JOIN users reporter
       ON reporter.id = dr.reported_by
      AND reporter.school_id = dr.school_id
     WHERE dr.id = ? AND dr.school_id = ?`,
    [id, schoolId],
  );
  return row ? normalizeDisciplineRecord(row) : undefined;
}

async function assertStudentBelongsToSchool(studentId: string, schoolId: string): Promise<void> {
  const student = await qGet<IdRow>("SELECT id FROM students WHERE id = ? AND school_id = ?", [
    studentId,
    schoolId,
  ]);
  if (!student) {
    throw new AppError("Student not found", 404);
  }
}

async function assertReporterBelongsToSchool(reporterId: string, schoolId: string): Promise<void> {
  const reporter = await qGet<IdRow>("SELECT id FROM users WHERE id = ? AND school_id = ?", [
    reporterId,
    schoolId,
  ]);
  if (!reporter) {
    throw new AppError("Reporter not found", 404);
  }
}

async function assertDisciplineUpdateScope(
  body: DisciplineUpdateBody,
  existing: AdminDisciplineRecord,
  schoolId: string,
): Promise<void> {
  const studentId = body.student_id ?? existing.student_id;
  const reporterId = body.reported_by ?? existing.reported_by;
  if (body.student_id !== undefined) {
    await assertStudentBelongsToSchool(studentId, schoolId);
  }
  if (body.reported_by !== undefined) {
    await assertReporterBelongsToSchool(reporterId, schoolId);
  }
}

function buildDisciplineUpdateParams(
  body: DisciplineUpdateBody,
  existing: AdminDisciplineRecord,
  id: string,
  schoolId: string,
): unknown[] {
  return [
    body.student_id ?? existing.student_id,
    body.incident_type ?? existing.incident_type,
    body.category ?? existing.category,
    body.title === undefined ? existing.title : body.title.trim(),
    optionalTextOrExisting(body.description, existing.description),
    optionalTextOrExisting(body.action_taken, existing.action_taken),
    body.reported_by ?? existing.reported_by,
    body.date ?? existing.date,
    parentNotifiedValue(body.parent_notified, existing.parent_notified),
    body.status ?? existing.status,
    id,
    schoolId,
  ];
}

router.get(
  "/",
  validate(adminDisciplineListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const studentId = typeof req.query.student_id === "string" ? req.query.student_id : "";
    const category = typeof req.query.category === "string" ? req.query.category : "";
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const incidentType = typeof req.query.incident_type === "string" ? req.query.incident_type : "";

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
      await assertStudentBelongsToSchool(studentId, schoolId);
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
    const records = (await qAll<DbDisciplineRecord>(sql, params)).map(normalizeDisciplineRecord);
    res.json({ status: "success", data: records });
  }),
);

router.get(
  "/stats/summary",
  validate(adminDisciplineStatsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const thisMonthStart = new Date();
    thisMonthStart.setUTCDate(1);
    thisMonthStart.setUTCHours(0, 0, 0, 0);
    const thisMonthDate = thisMonthStart.toISOString().split("T")[0];
    const [total, open, thisMonth, byCategory] = await Promise.all([
      qGet<CountRow>("SELECT COUNT(*) as count FROM discipline_records WHERE school_id = ?", [
        schoolId,
      ]),
      qGet<CountRow>(
        "SELECT COUNT(*) as count FROM discipline_records WHERE school_id = ? AND status = 'open'",
        [schoolId],
      ),
      qGet<CountRow>(
        "SELECT COUNT(*) as count FROM discipline_records WHERE school_id = ? AND date >= ?",
        [schoolId, thisMonthDate],
      ),
      qAll<DbDisciplineCategoryCount>(
        "SELECT category, COUNT(*) as count FROM discipline_records WHERE school_id = ? GROUP BY category",
        [schoolId],
      ),
    ]);

    res.json({
      status: "success",
      data: {
        total: toNumber(total?.count),
        open: toNumber(open?.count),
        this_month: toNumber(thisMonth?.count),
        by_category: byCategory.map(normalizeCategoryCount),
      },
    });
  }),
);

router.get(
  "/:id",
  validate(adminDisciplineIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const record = await getDisciplineRecord(req.params.id, schoolId);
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

    await assertStudentBelongsToSchool(student_id, schoolId);
    await assertReporterBelongsToSchool(reporterId, schoolId);

    const id = uuidv4();
    await qRun(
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
      [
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
      ],
    );

    const record = await getDisciplineRecord(id, schoolId);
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
    const existing = await getDisciplineRecord(req.params.id, schoolId);
    if (!existing) {
      throw new AppError("Discipline record not found", 404);
    }

    const body = req.body as DisciplineUpdateBody;
    await assertDisciplineUpdateScope(body, existing, schoolId);

    await qRun(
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
      buildDisciplineUpdateParams(body, existing, req.params.id, schoolId),
    );

    const updated = await getDisciplineRecord(req.params.id, schoolId);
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
    const existing = await getDisciplineRecord(req.params.id, schoolId);
    if (!existing) {
      throw new AppError("Discipline record not found", 404);
    }

    await qRun("DELETE FROM discipline_records WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    res.json({
      status: "success",
      data: { id: req.params.id, student_id: existing.student_id },
    });
  }),
);

export default router;
