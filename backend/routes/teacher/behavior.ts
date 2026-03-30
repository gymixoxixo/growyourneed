import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { disciplineSchema } from "../../validations";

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
  parent_notified: number;
  status: string;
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

const COLS = `dr.id, dr.student_id, dr.incident_type, dr.category, dr.title,
  dr.description, dr.action_taken, dr.reported_by,
  reporter.name AS reporter_name,
  dr.date, dr.parent_notified, dr.status,
  s.name AS student_name,
  dr.school_id, dr.created_at, dr.updated_at`;

const router = Router();
router.use(protect);

// GET /api/teacher/behavior — all discipline records for the school
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student_id =
      typeof req.query.student_id === "string"
        ? req.query.student_id
        : undefined;
    const category =
      typeof req.query.category === "string" ? req.query.category : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;

    let query = `SELECT ${COLS}
      FROM discipline_records dr
      LEFT JOIN students s ON dr.student_id = s.id
      LEFT JOIN users reporter ON dr.reported_by = reporter.id
      WHERE dr.school_id = ?`;
    const params: string[] = [req.user.school_id];

    if (student_id) {
      query += " AND dr.student_id = ?";
      params.push(student_id);
    }
    if (category) {
      query += " AND dr.category = ?";
      params.push(category);
    }
    if (status) {
      query += " AND dr.status = ?";
      params.push(status);
    }
    query += " ORDER BY dr.date DESC";

    const data = db.prepare(query).all(...params) as DisciplineRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/behavior/stats — aggregate counts
router.get(
  "/stats",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const month = new Date().toISOString().slice(0, 7); // "YYYY-MM"

    const total = (
      db
        .prepare(
          "SELECT COUNT(*) AS count FROM discipline_records WHERE school_id = ?",
        )
        .get(req.user.school_id) as { count: number }
    ).count;

    const positive = (
      db
        .prepare(
          "SELECT COUNT(*) AS count FROM discipline_records WHERE school_id = ? AND category = 'positive'",
        )
        .get(req.user.school_id) as { count: number }
    ).count;

    const negative = (
      db
        .prepare(
          "SELECT COUNT(*) AS count FROM discipline_records WHERE school_id = ? AND category != 'positive'",
        )
        .get(req.user.school_id) as { count: number }
    ).count;

    const this_month = (
      db
        .prepare(
          "SELECT COUNT(*) AS count FROM discipline_records WHERE school_id = ? AND strftime('%Y-%m', date) = ?",
        )
        .get(req.user.school_id, month) as { count: number }
    ).count;

    const stats: BehaviorStats = { total, positive, negative, this_month };
    res.json({ status: "success", data: stats });
  }),
);

// GET /api/teacher/behavior/praise — positive category records
router.get(
  "/praise",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = db
      .prepare(
        `SELECT ${COLS}
         FROM discipline_records dr
         LEFT JOIN students s ON dr.student_id = s.id
         LEFT JOIN users reporter ON dr.reported_by = reporter.id
         WHERE dr.school_id = ? AND dr.category = 'positive'
         ORDER BY dr.date DESC`,
      )
      .all(req.user.school_id) as DisciplineRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/behavior/:id — single record
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${COLS}
         FROM discipline_records dr
         LEFT JOIN students s ON dr.student_id = s.id
         LEFT JOIN users reporter ON dr.reported_by = reporter.id
         WHERE dr.id = ? AND dr.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as DisciplineRow | undefined;
    if (!data) return next(new AppError("Record not found", 404));
    res.json({ status: "success", data });
  }),
);

// POST /api/teacher/behavior — report a discipline record
router.post(
  "/",
  restrictTo("teacher", "admin"),
  validate(disciplineSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      student_id,
      incident_type,
      category,
      title,
      description,
      action_taken,
      date,
      parent_notified,
    } = req.body as {
      student_id: string;
      incident_type: string;
      category: string;
      title: string;
      description?: string;
      action_taken?: string;
      date: string;
      parent_notified?: boolean;
    };

    const id = uuidv4();
    db.prepare(
      `INSERT INTO discipline_records
         (id, student_id, incident_type, category, title, description, action_taken,
          reported_by, date, parent_notified, status, school_id)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      student_id,
      incident_type,
      category,
      title,
      description ?? null,
      action_taken ?? null,
      req.user.id,
      date,
      parent_notified ? 1 : 0,
      "open",
      req.user.school_id,
    );

    const record = db
      .prepare(
        `SELECT ${COLS}
         FROM discipline_records dr
         LEFT JOIN students s ON dr.student_id = s.id
         LEFT JOIN users reporter ON dr.reported_by = reporter.id
         WHERE dr.id = ? AND dr.school_id = ?`,
      )
      .get(id, req.user.school_id) as DisciplineRow;
    res.status(201).json({ status: "success", data: record });
  }),
);

// PUT /api/teacher/behavior/:id — update a record
router.put(
  "/:id",
  restrictTo("teacher", "admin"),
  validate(disciplineSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        "SELECT id FROM discipline_records WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.school_id) as { id: string } | undefined;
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
    } = req.body as {
      student_id: string;
      incident_type: string;
      category: string;
      title: string;
      description?: string;
      action_taken?: string;
      date: string;
      parent_notified?: boolean;
    };
    db.prepare(
      `UPDATE discipline_records
       SET student_id=?, incident_type=?, category=?, title=?, description=?,
           action_taken=?, date=?, parent_notified=?, updated_at=CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      student_id,
      incident_type,
      category,
      title,
      description ?? null,
      action_taken ?? null,
      date,
      parent_notified ? 1 : 0,
      req.params.id,
      req.user.school_id,
    );

    const updated = db
      .prepare(
        `SELECT ${COLS}
         FROM discipline_records dr
         LEFT JOIN students s ON dr.student_id = s.id
         LEFT JOIN users reporter ON dr.reported_by = reporter.id
         WHERE dr.id = ? AND dr.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as DisciplineRow;
    res.json({ status: "success", data: updated });
  }),
);

// DELETE /api/teacher/behavior/:id — delete a record
router.delete(
  "/:id",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        "SELECT id FROM discipline_records WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.school_id) as { id: string } | undefined;
    if (!existing) return next(new AppError("Record not found", 404));

    db.prepare(
      "DELETE FROM discipline_records WHERE id = ? AND school_id = ?",
    ).run(req.params.id, req.user.school_id);
    res.status(204).send();
  }),
);

export default router;
