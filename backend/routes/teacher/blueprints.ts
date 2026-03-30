import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface BlueprintRow {
  id: string;
  teacher_id: string;
  title: string;
  description: string | null;
  subject: string | null;
  grade_level: string | null;
  lessons_json: string;
  status: "draft" | "shared" | "archived";
  school_id: string;
  created_at: string;
  updated_at: string;
}

const router = Router();
router.use(protect);

// GET /api/teacher/blueprints — own + shared from school
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const blueprints = db
      .prepare(
        `SELECT b.*, u.name AS author_name FROM curriculum_blueprints b
         LEFT JOIN users u ON u.id = b.teacher_id
         WHERE (b.teacher_id = ? OR b.status = 'shared') AND b.school_id = ?
         ORDER BY b.updated_at DESC`,
      )
      .all(req.user.id, req.user.school_id) as (BlueprintRow & {
      author_name: string;
    })[];
    res.json({ status: "success", data: blueprints });
  }),
);

// GET /api/teacher/blueprints/:id
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const blueprint = db
      .prepare(
        `SELECT id, teacher_id, title, description, subject, grade_level, lessons_json, status, school_id, created_at, updated_at FROM curriculum_blueprints WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as BlueprintRow | undefined;
    if (!blueprint) throw new AppError("Blueprint not found", 404);
    res.json({ status: "success", data: blueprint });
  }),
);

// POST /api/teacher/blueprints
router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { title, description, subject, grade_level, lessons, status } =
      req.body as {
        title: string;
        description?: string;
        subject?: string;
        grade_level?: string;
        lessons?: unknown[];
        status?: string;
      };
    if (!title) throw new AppError("title is required", 400);
    const id = uuidv4();
    db.prepare(
      `INSERT INTO curriculum_blueprints (id, teacher_id, title, description, subject, grade_level, lessons_json, status, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      req.user.id,
      title,
      description ?? null,
      subject ?? null,
      grade_level ?? null,
      JSON.stringify(lessons ?? []),
      status ?? "draft",
      req.user.school_id,
    );
    const bp = db
      .prepare(
        `SELECT id, teacher_id, title, description, subject, grade_level, lessons_json, status, school_id, created_at, updated_at FROM curriculum_blueprints WHERE id = ?`,
      )
      .get(id) as BlueprintRow;
    res.status(201).json({ status: "success", data: bp });
  }),
);

// PUT /api/teacher/blueprints/:id
router.put(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        `SELECT id, teacher_id, title, description, subject, grade_level, lessons_json, status, school_id, created_at, updated_at FROM curriculum_blueprints WHERE id = ? AND teacher_id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.id, req.user.school_id) as
      | BlueprintRow
      | undefined;
    if (!existing) throw new AppError("Blueprint not found", 404);
    const { title, description, subject, grade_level, lessons, status } =
      req.body as {
        title?: string;
        description?: string;
        subject?: string;
        grade_level?: string;
        lessons?: unknown[];
        status?: string;
      };
    db.prepare(
      `UPDATE curriculum_blueprints SET title = ?, description = ?, subject = ?, grade_level = ?, lessons_json = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ).run(
      title ?? existing.title,
      description ?? existing.description,
      subject ?? existing.subject,
      grade_level ?? existing.grade_level,
      lessons !== undefined ? JSON.stringify(lessons) : existing.lessons_json,
      status ?? existing.status,
      req.params.id,
    );
    res.json({ status: "success", data: null });
  }),
);

// DELETE /api/teacher/blueprints/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        `SELECT id FROM curriculum_blueprints WHERE id = ? AND teacher_id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.id, req.user.school_id);
    if (!existing) throw new AppError("Blueprint not found", 404);
    db.prepare(`DELETE FROM curriculum_blueprints WHERE id = ?`).run(
      req.params.id,
    );
    res.json({ status: "success", data: null });
  }),
);

export default router;
