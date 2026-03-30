import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  teacherReviewCreateSchema,
  teacherReviewUpdateSchema,
} from "../../validations";

interface ReviewRow {
  id: string;
  teacher_id: string;
  reviewer_id: string;
  review_period: string;
  categories_json: string;
  overall_score: number | null;
  strengths: string | null;
  areas_for_growth: string | null;
  goals_json: string;
  status: "draft" | "submitted" | "acknowledged" | "final";
  school_id: string;
  created_at: string;
  updated_at: string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "staff"));

// GET /api/admin/reviews
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { teacher_id, status, period } = req.query as {
      teacher_id?: string;
      status?: string;
      period?: string;
    };
    let sql = `SELECT r.*, u.name AS teacher_name, rv.name AS reviewer_name
               FROM teacher_reviews r
               JOIN users u ON u.id = r.teacher_id
               LEFT JOIN users rv ON rv.id = r.reviewer_id
               WHERE r.school_id = ?`;
    const params: string[] = [req.user.school_id];
    if (teacher_id) {
      sql += ` AND r.teacher_id = ?`;
      params.push(teacher_id);
    }
    if (status) {
      sql += ` AND r.status = ?`;
      params.push(status);
    }
    if (period) {
      sql += ` AND r.review_period = ?`;
      params.push(period);
    }
    sql += ` ORDER BY r.created_at DESC`;
    const reviews = db.prepare(sql).all(...params);
    res.json({ status: "success", data: reviews });
  }),
);

// POST /api/admin/reviews
router.post(
  "/",
  validate(teacherReviewCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      teacher_id,
      review_period,
      categories,
      overall_score,
      strengths,
      areas_for_growth,
      goals,
    } = req.body as {
      teacher_id: string;
      review_period: string;
      categories?: Record<string, number>;
      overall_score?: number;
      strengths?: string;
      areas_for_growth?: string;
      goals?: unknown[];
    };
    if (!teacher_id || !review_period)
      throw new AppError("teacher_id and review_period are required", 400);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO teacher_reviews (id, teacher_id, reviewer_id, review_period, categories_json, overall_score, strengths, areas_for_growth, goals_json, status, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?)`,
    ).run(
      id,
      teacher_id,
      req.user.id,
      review_period,
      JSON.stringify(categories ?? {}),
      overall_score ?? null,
      strengths ?? null,
      areas_for_growth ?? null,
      JSON.stringify(goals ?? []),
      req.user.school_id,
    );

    const review = db
      .prepare(
        `SELECT id, teacher_id, reviewer_id, review_period, categories_json, overall_score, strengths, areas_for_growth, goals_json, status, school_id, created_at, updated_at FROM teacher_reviews WHERE id = ?`,
      )
      .get(id) as ReviewRow;
    res.status(201).json({ status: "success", data: review });
  }),
);

// PUT /api/admin/reviews/:id
router.put(
  "/:id",
  validate(teacherReviewUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        `SELECT id, teacher_id, reviewer_id, review_period, categories_json, overall_score, strengths, areas_for_growth, goals_json, status, school_id, created_at, updated_at FROM teacher_reviews WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as ReviewRow | undefined;
    if (!existing) throw new AppError("Review not found", 404);

    const {
      categories,
      overall_score,
      strengths,
      areas_for_growth,
      goals,
      status,
    } = req.body as {
      categories?: Record<string, number>;
      overall_score?: number;
      strengths?: string;
      areas_for_growth?: string;
      goals?: unknown[];
      status?: string;
    };
    db.prepare(
      `UPDATE teacher_reviews SET categories_json = ?, overall_score = ?, strengths = ?, areas_for_growth = ?, goals_json = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ).run(
      categories !== undefined
        ? JSON.stringify(categories)
        : existing.categories_json,
      overall_score ?? existing.overall_score,
      strengths ?? existing.strengths,
      areas_for_growth ?? existing.areas_for_growth,
      goals !== undefined ? JSON.stringify(goals) : existing.goals_json,
      status ?? existing.status,
      req.params.id,
    );
    res.json({ status: "success", data: null });
  }),
);

// DELETE /api/admin/reviews/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(`SELECT id FROM teacher_reviews WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!existing) throw new AppError("Review not found", 404);
    db.prepare(`DELETE FROM teacher_reviews WHERE id = ?`).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
