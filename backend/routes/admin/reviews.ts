import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminTeacherReview,
  AdminTeacherReviewCreatePayload,
  AdminTeacherReviewUpdatePayload,
} from "../../../shared/admin-hr-performance";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  teacherReviewCreateSchema,
  teacherReviewIdSchema,
  teacherReviewListSchema,
  teacherReviewUpdateSchema,
} from "../../validations";

type NullableNumericValue = number | string | null;

interface DbTeacherReview extends Omit<AdminTeacherReview, "overall_score"> {
  overall_score: NullableNumericValue;
}

const REVIEW_COLUMNS = `
  r.id, r.teacher_id, r.reviewer_id, r.review_period, r.categories_json,
  r.overall_score, r.strengths, r.areas_for_growth, r.goals_json, r.status,
  r.school_id, r.created_at, r.updated_at, u.name AS teacher_name,
  rv.name AS reviewer_name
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
  if (value === undefined) return;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nextOptionalText(value: string | undefined, fallback: string | null) {
  const normalized = normalizeOptionalText(value);
  return normalized === undefined ? fallback : normalized;
}

function nextRequiredText(value: string | undefined, fallback: string) {
  return value === undefined ? fallback : value.trim();
}

function toNullableNumber(value: NullableNumericValue | undefined) {
  if (value === null || value === undefined) return null;
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : null;
}

function normalizeReview(row: DbTeacherReview): AdminTeacherReview {
  return {
    ...row,
    overall_score: toNullableNumber(row.overall_score),
  };
}

async function assertTeacherBelongsToSchool(teacherId: string, schoolId: string) {
  const teacher = await qGet<{ id: string }>(
    "SELECT id FROM users WHERE id = ? AND school_id = ? AND role = 'teacher'",
    [teacherId, schoolId],
  );
  if (!teacher) {
    throw new AppError("Teacher not found", 404);
  }
}

async function getTeacherReview(id: string, schoolId: string) {
  const row = await qGet<DbTeacherReview>(
    `SELECT ${REVIEW_COLUMNS}
     FROM teacher_reviews r
     INNER JOIN users u
       ON u.id = r.teacher_id
      AND u.school_id = r.school_id
     LEFT JOIN users rv
       ON rv.id = r.reviewer_id
      AND rv.school_id = r.school_id
     WHERE r.id = ? AND r.school_id = ?`,
    [id, schoolId],
  );
  return row ? normalizeReview(row) : undefined;
}

router.get(
  "/",
  validate(teacherReviewListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const teacherId = typeof req.query.teacher_id === "string" ? req.query.teacher_id : "";
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const period = typeof req.query.period === "string" ? req.query.period.trim() : "";

    let sql = `SELECT ${REVIEW_COLUMNS}
               FROM teacher_reviews r
               INNER JOIN users u
                 ON u.id = r.teacher_id
                AND u.school_id = r.school_id
               LEFT JOIN users rv
                 ON rv.id = r.reviewer_id
                AND rv.school_id = r.school_id
               WHERE r.school_id = ?`;
    const params: string[] = [schoolId];

    if (teacherId) {
      sql += " AND r.teacher_id = ?";
      params.push(teacherId);
    }
    if (status) {
      sql += " AND r.status = ?";
      params.push(status);
    }
    if (period) {
      sql += " AND r.review_period = ?";
      params.push(period);
    }

    sql += " ORDER BY r.created_at DESC";
    const rows = await qAll<DbTeacherReview>(sql, params);
    const reviews = rows.map(normalizeReview);
    res.json({ status: "success", data: reviews });
  }),
);

router.post(
  "/",
  validate(teacherReviewCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const {
      teacher_id,
      review_period,
      categories,
      overall_score,
      strengths,
      areas_for_growth,
      goals,
      status,
    } = req.body as AdminTeacherReviewCreatePayload;

    await assertTeacherBelongsToSchool(teacher_id, schoolId);

    const id = uuidv4();
    await qRun(
      `INSERT INTO teacher_reviews (
         id, teacher_id, reviewer_id, review_period, categories_json,
         overall_score, strengths, areas_for_growth, goals_json, status,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        teacher_id,
        req.user.id,
        review_period.trim(),
        JSON.stringify(categories ?? {}),
        overall_score ?? null,
        normalizeOptionalText(strengths) ?? null,
        normalizeOptionalText(areas_for_growth) ?? null,
        JSON.stringify(goals ?? []),
        status ?? "draft",
        schoolId,
      ],
    );

    const review = await getTeacherReview(id, schoolId);
    if (!review) throw new AppError("Teacher review could not be loaded", 500);
    res.status(201).json({ status: "success", data: review });
  }),
);

router.put(
  "/:id",
  validate(teacherReviewUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getTeacherReview(req.params.id, schoolId);
    if (!existing) throw new AppError("Review not found", 404);

    const { review_period, categories, overall_score, strengths, areas_for_growth, goals, status } =
      req.body as Omit<AdminTeacherReviewUpdatePayload, "id">;

    await qRun(
      `UPDATE teacher_reviews SET
         review_period = ?,
         categories_json = ?,
         overall_score = ?,
         strengths = ?,
         areas_for_growth = ?,
         goals_json = ?,
         status = ?,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        nextRequiredText(review_period, existing.review_period),
        categories !== undefined ? JSON.stringify(categories) : existing.categories_json,
        overall_score ?? existing.overall_score,
        nextOptionalText(strengths, existing.strengths),
        nextOptionalText(areas_for_growth, existing.areas_for_growth),
        goals !== undefined ? JSON.stringify(goals) : existing.goals_json,
        status ?? existing.status,
        req.params.id,
        schoolId,
      ],
    );

    const review = await getTeacherReview(req.params.id, schoolId);
    if (!review) throw new AppError("Teacher review could not be loaded", 500);
    res.json({ status: "success", data: review });
  }),
);

router.delete(
  "/:id",
  validate(teacherReviewIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getTeacherReview(req.params.id, schoolId);
    if (!existing) throw new AppError("Review not found", 404);

    await qRun("DELETE FROM teacher_reviews WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
