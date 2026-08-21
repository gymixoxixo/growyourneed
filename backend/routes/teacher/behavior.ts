import { type NextFunction, type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { disciplineSchema } from "../../validations";

type NumericValue = number | string;
type DisciplineCategory =
  | "academic"
  | "attendance"
  | "behavioral"
  | "bullying"
  | "other"
  | "positive"
  | "vandalism";
type IncidentType = "critical" | "major" | "minor" | "moderate";
type DisciplineStatus = "escalated" | "investigating" | "open" | "resolved";

interface DisciplineRow {
  id: string;
  student_id: string;
  incident_type: string;
  category: string;
  title: string;
  description: string | null;
  action_taken: string | null;
  reported_by: string | null;
  reporter_name: string | null;
  date: string;
  parent_notified: NumericValue;
  status: DisciplineStatus;
  student_name: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface BehaviorStats {
  total: number;
  positive: number;
  negative: number;
  this_month: number;
}

interface CountRow {
  count: NumericValue;
}

interface DisciplinePayload {
  student_id: string;
  incident_type?: IncidentType;
  category?: DisciplineCategory | "behavior";
  title: string;
  description?: string;
  action_taken?: string;
  date?: string;
  parent_notified?: boolean;
  status?: DisciplineStatus;
}

const COLS = `dr.id, dr.student_id, dr.incident_type, dr.category, dr.title,
  dr.description, dr.action_taken, dr.reported_by,
  reporter.name AS reporter_name,
  dr.date, dr.parent_notified, dr.status,
  s.name AS student_name,
  dr.school_id, dr.created_at, dr.updated_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("teacher", "admin"));

function requireTeacherBehaviorSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped behavior access required", 403);
  }
  return req.user.school_id;
}

function toNumber(value: NumericValue | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function normalizeDisciplineRecord(row: DisciplineRow): DisciplineRow {
  return {
    ...row,
    parent_notified: toNumber(row.parent_notified),
  };
}

function normalizeOptionalText(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeCategory(category: DisciplinePayload["category"]): DisciplineCategory {
  if (category === "behavior") return "behavioral";
  return category ?? "behavioral";
}

function getTodayDate() {
  return new Date().toISOString().split("T")[0] ?? "";
}

async function getBehaviorRecord(id: string, schoolId: string): Promise<DisciplineRow | undefined> {
  const row = await qGet<DisciplineRow>(
    `SELECT ${COLS}
     FROM discipline_records dr
     LEFT JOIN students s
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

async function assertStudentBelongsToSchool(studentId: string, schoolId: string) {
  const student = await qGet<{ id: string }>(
    "SELECT id FROM students WHERE id = ? AND school_id = ?",
    [studentId, schoolId],
  );
  if (!student) {
    throw new AppError("Student not found", 404);
  }
}

async function countDisciplineRecords(sql: string, params: string[]): Promise<number> {
  const row = await qGet<CountRow>(sql, params);
  return toNumber(row?.count);
}

// GET /api/teacher/behavior — all discipline records for the school
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherBehaviorSchoolId(req);
    const student_id = typeof req.query.student_id === "string" ? req.query.student_id : undefined;
    const category = typeof req.query.category === "string" ? req.query.category : undefined;
    const status = typeof req.query.status === "string" ? req.query.status : undefined;

    let query = `SELECT ${COLS}
      FROM discipline_records dr
      LEFT JOIN students s
        ON s.id = dr.student_id
       AND s.school_id = dr.school_id
      LEFT JOIN users reporter
        ON reporter.id = dr.reported_by
       AND reporter.school_id = dr.school_id
      WHERE dr.school_id = ?`;
    const params: string[] = [schoolId];

    if (student_id) {
      await assertStudentBelongsToSchool(student_id, schoolId);
      query += " AND dr.student_id = ?";
      params.push(student_id);
    }
    if (category) {
      query += " AND dr.category = ?";
      params.push(normalizeCategory(category as DisciplinePayload["category"]));
    }
    if (status) {
      query += " AND dr.status = ?";
      params.push(status);
    }
    query += " ORDER BY dr.date DESC";

    const data = (await qAll<DisciplineRow>(query, params)).map(normalizeDisciplineRecord);
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/behavior/stats — aggregate counts
router.get(
  "/stats",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherBehaviorSchoolId(req);
    const thisMonthStart = new Date();
    thisMonthStart.setUTCDate(1);
    thisMonthStart.setUTCHours(0, 0, 0, 0);
    const thisMonthDate = thisMonthStart.toISOString().split("T")[0] ?? getTodayDate();

    const [total, positive, negative, this_month] = await Promise.all([
      countDisciplineRecords(
        "SELECT COUNT(*) AS count FROM discipline_records WHERE school_id = ?",
        [schoolId],
      ),
      countDisciplineRecords(
        "SELECT COUNT(*) AS count FROM discipline_records WHERE school_id = ? AND category = 'positive'",
        [schoolId],
      ),
      countDisciplineRecords(
        "SELECT COUNT(*) AS count FROM discipline_records WHERE school_id = ? AND category != 'positive'",
        [schoolId],
      ),
      countDisciplineRecords(
        "SELECT COUNT(*) AS count FROM discipline_records WHERE school_id = ? AND date >= ?",
        [schoolId, thisMonthDate],
      ),
    ]);

    const stats: BehaviorStats = { total, positive, negative, this_month };
    res.json({ status: "success", data: stats });
  }),
);

// GET /api/teacher/behavior/praise — positive category records
router.get(
  "/praise",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherBehaviorSchoolId(req);
    const data = (
      await qAll<DisciplineRow>(
        `SELECT ${COLS}
         FROM discipline_records dr
         LEFT JOIN students s
           ON s.id = dr.student_id
          AND s.school_id = dr.school_id
         LEFT JOIN users reporter
           ON reporter.id = dr.reported_by
          AND reporter.school_id = dr.school_id
         WHERE dr.school_id = ? AND dr.category = 'positive'
         ORDER BY dr.date DESC`,
        [schoolId],
      )
    ).map(normalizeDisciplineRecord);
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/behavior/:id — single record
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireTeacherBehaviorSchoolId(req);
    const data = await getBehaviorRecord(req.params.id, schoolId);
    if (!data) return next(new AppError("Record not found", 404));
    res.json({ status: "success", data });
  }),
);

// POST /api/teacher/behavior — report a discipline record
router.post(
  "/",
  validate(disciplineSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherBehaviorSchoolId(req);
    const {
      student_id,
      incident_type,
      category,
      title,
      description,
      action_taken,
      date,
      parent_notified,
      status,
    } = req.body as DisciplinePayload;
    await assertStudentBelongsToSchool(student_id, schoolId);

    const id = uuidv4();
    await qRun(
      `INSERT INTO discipline_records
         (id, student_id, incident_type, category, title, description, action_taken,
          reported_by, date, parent_notified, status, school_id)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        id,
        student_id,
        incident_type ?? "minor",
        normalizeCategory(category),
        title.trim(),
        normalizeOptionalText(description),
        normalizeOptionalText(action_taken),
        req.user.id,
        date ?? getTodayDate(),
        parent_notified ? 1 : 0,
        status ?? "open",
        schoolId,
      ],
    );

    const record = await getBehaviorRecord(id, schoolId);
    if (!record) {
      throw new AppError("Record could not be loaded after creation", 500);
    }
    res.status(201).json({ status: "success", data: record });
  }),
);

// PUT /api/teacher/behavior/:id — update a record
router.put(
  "/:id",
  validate(disciplineSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireTeacherBehaviorSchoolId(req);
    const existing = await qGet<{ id: string }>(
      "SELECT id FROM discipline_records WHERE id = ? AND school_id = ?",
      [req.params.id, schoolId],
    );
    if (!existing) return next(new AppError("Record not found", 404));

    const {
      student_id,
      incident_type,
      category,
      title,
      description,
      action_taken,
      date,
      parent_notified,
      status,
    } = req.body as DisciplinePayload;
    await assertStudentBelongsToSchool(student_id, schoolId);

    await qRun(
      `UPDATE discipline_records
       SET student_id=?, incident_type=?, category=?, title=?, description=?,
           action_taken=?, date=?, parent_notified=?, status=?, updated_at=CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        student_id,
        incident_type ?? "minor",
        normalizeCategory(category),
        title.trim(),
        normalizeOptionalText(description),
        normalizeOptionalText(action_taken),
        date ?? getTodayDate(),
        parent_notified ? 1 : 0,
        status ?? "open",
        req.params.id,
        schoolId,
      ],
    );

    const updated = await getBehaviorRecord(req.params.id, schoolId);
    if (!updated) {
      throw new AppError("Record could not be loaded after update", 500);
    }
    res.json({ status: "success", data: updated });
  }),
);

// DELETE /api/teacher/behavior/:id — delete a record
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireTeacherBehaviorSchoolId(req);
    const existing = await qGet<{ id: string }>(
      "SELECT id FROM discipline_records WHERE id = ? AND school_id = ?",
      [req.params.id, schoolId],
    );
    if (!existing) return next(new AppError("Record not found", 404));

    await qRun("DELETE FROM discipline_records WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    res.status(204).send();
  }),
);

export default router;
