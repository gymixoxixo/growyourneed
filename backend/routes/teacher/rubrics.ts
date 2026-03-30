import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface RubricRow {
  id: string;
  title: string;
  description: string | null;
  teacher_id: string;
  is_shared: number;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface RubricCriterionRow {
  id: string;
  rubric_id: string;
  criterion: string;
  weight: number;
  levels_json: string;
  school_id: string;
}

const router = Router();
router.use(protect);

// GET /api/teacher/rubrics
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const rubrics = db
      .prepare(
        `SELECT id, title, description, teacher_id, is_shared, school_id, created_at, updated_at FROM rubrics WHERE (teacher_id = ? OR is_shared = 1) AND school_id = ? ORDER BY created_at DESC`,
      )
      .all(req.user.id, req.user.school_id) as RubricRow[];
    res.json({ status: "success", data: rubrics });
  }),
);

// GET /api/teacher/rubrics/:id
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const rubric = db
      .prepare(
        `SELECT id, title, description, teacher_id, is_shared, school_id, created_at, updated_at FROM rubrics WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as RubricRow | undefined;
    if (!rubric) throw new AppError("Rubric not found", 404);

    const criteria = db
      .prepare(
        `SELECT id, rubric_id, criterion, weight, levels_json, school_id FROM rubric_criteria WHERE rubric_id = ? AND school_id = ? ORDER BY rowid`,
      )
      .all(req.params.id, req.user.school_id) as RubricCriterionRow[];

    res.json({ status: "success", data: { ...rubric, criteria } });
  }),
);

// POST /api/teacher/rubrics
router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { title, description, is_shared, criteria } = req.body as {
      title: string;
      description?: string;
      is_shared?: boolean;
      criteria?: Array<{
        criterion: string;
        weight?: number;
        levels_json: string;
      }>;
    };
    if (!title) throw new AppError("title is required", 400);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO rubrics (id, title, description, teacher_id, is_shared, school_id) VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      title,
      description ?? null,
      req.user.id,
      is_shared ? 1 : 0,
      req.user.school_id,
    );

    if (Array.isArray(criteria) && criteria.length > 0) {
      const insertCrit = db.prepare(
        `INSERT INTO rubric_criteria (id, rubric_id, criterion, weight, levels_json, school_id) VALUES (?, ?, ?, ?, ?, ?)`,
      );
      for (const c of criteria) {
        insertCrit.run(
          uuidv4(),
          id,
          c.criterion,
          c.weight ?? 1,
          c.levels_json,
          req.user.school_id,
        );
      }
    }

    const rubric = db
      .prepare(
        `SELECT id, title, description, teacher_id, is_shared, school_id, created_at, updated_at FROM rubrics WHERE id = ?`,
      )
      .get(id) as RubricRow;
    const rubricCriteria = db
      .prepare(
        `SELECT id, rubric_id, criterion, weight, levels_json, school_id FROM rubric_criteria WHERE rubric_id = ? AND school_id = ? ORDER BY rowid`,
      )
      .all(id, req.user.school_id) as RubricCriterionRow[];
    res.status(201).json({
      status: "success",
      data: { ...rubric, criteria: rubricCriteria },
    });
  }),
);

// PUT /api/teacher/rubrics/:id
router.put(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        `SELECT id, title, description, teacher_id, is_shared, school_id, created_at, updated_at FROM rubrics WHERE id = ? AND teacher_id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.id, req.user.school_id) as
      | RubricRow
      | undefined;
    if (!existing) throw new AppError("Rubric not found", 404);

    const { title, description, is_shared, criteria } = req.body as {
      title?: string;
      description?: string;
      is_shared?: boolean;
      criteria?: Array<{
        criterion: string;
        weight?: number;
        levels_json: string;
      }>;
    };

    db.prepare(
      `UPDATE rubrics SET title = ?, description = ?, is_shared = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ).run(
      title ?? existing.title,
      description ?? existing.description,
      is_shared !== undefined ? (is_shared ? 1 : 0) : existing.is_shared,
      req.params.id,
    );

    if (Array.isArray(criteria)) {
      db.prepare(
        `DELETE FROM rubric_criteria WHERE rubric_id = ? AND school_id = ?`,
      ).run(req.params.id, req.user.school_id);
      const insertCrit = db.prepare(
        `INSERT INTO rubric_criteria (id, rubric_id, criterion, weight, levels_json, school_id) VALUES (?, ?, ?, ?, ?, ?)`,
      );
      for (const c of criteria) {
        insertCrit.run(
          uuidv4(),
          req.params.id,
          c.criterion,
          c.weight ?? 1,
          c.levels_json,
          req.user.school_id,
        );
      }
    }

    res.json({ status: "success", data: null });
  }),
);

// DELETE /api/teacher/rubrics/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        `SELECT id FROM rubrics WHERE id = ? AND teacher_id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.id, req.user.school_id);
    if (!existing) throw new AppError("Rubric not found", 404);
    db.prepare(`DELETE FROM rubrics WHERE id = ?`).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
