import { Response, Router } from "express";
import type {
  TeacherHelpArticle,
  TeacherHelpArticleListResponse,
  TeacherHelpArticleResponse,
  TeacherHelpCategoriesResponse,
  TeacherHelpCategorySummary,
} from "../../../shared/teacher-help";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  teacherHelpArticleQuerySchema,
  teacherHelpArticleSlugParamSchema,
  teacherHelpCategoriesQuerySchema,
} from "../../validations";

interface HelpArticleQueryFilters {
  query: string;
  category: string;
  searchPattern: string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("teacher"));

function requireTeacherSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("Teacher school context is required", 403);
  }

  return req.user.school_id;
}

const getHelpArticleFilters = (req: AuthRequest): HelpArticleQueryFilters => {
  const query = String(req.query.q ?? "").trim().toLowerCase();
  const category = String(req.query.category ?? "").trim().toLowerCase();

  return {
    query,
    category,
    searchPattern: query ? `%${query}%` : "",
  };
};

router.get(
  "/categories",
  validate(teacherHelpCategoriesQuerySchema),
  catchAsync(
    async (req: AuthRequest, res: Response<TeacherHelpCategoriesResponse>) => {
      const schoolId = requireTeacherSchoolId(req);
      const categories = db
        .prepare(
          `SELECT
             category,
             COUNT(*) AS article_count,
             MAX(updated_at) AS updated_at
           FROM help_articles
           WHERE is_published = 1
             AND audience IN ('teacher', 'all')
             AND (school_id IS NULL OR school_id = ?)
           GROUP BY category
           ORDER BY category ASC`,
        )
        .all(schoolId) as TeacherHelpCategorySummary[];

      const response: TeacherHelpCategoriesResponse = {
        status: "success",
        data: categories,
      };
      res.json(response);
    },
  ),
);

router.get(
  "/articles",
  validate(teacherHelpArticleQuerySchema),
  catchAsync(
    async (req: AuthRequest, res: Response<TeacherHelpArticleListResponse>) => {
      const schoolId = requireTeacherSchoolId(req);
      const filters = getHelpArticleFilters(req);
      const articles = db
        .prepare(
          `SELECT
             id,
             slug,
             title,
             summary,
             body_markdown,
             category,
             icon,
             sort_order,
             updated_at
           FROM help_articles
           WHERE is_published = 1
             AND audience IN ('teacher', 'all')
             AND (school_id IS NULL OR school_id = ?)
             AND (? = '' OR LOWER(category) = ?)
             AND (
               ? = ''
               OR LOWER(title) LIKE ?
               OR LOWER(COALESCE(summary, '')) LIKE ?
               OR LOWER(body_markdown) LIKE ?
               OR LOWER(category) LIKE ?
             )
           ORDER BY category ASC, sort_order ASC, title ASC`,
        )
        .all(
          schoolId,
          filters.category,
          filters.category,
          filters.query,
          filters.searchPattern,
          filters.searchPattern,
          filters.searchPattern,
          filters.searchPattern,
        ) as TeacherHelpArticle[];

      const response: TeacherHelpArticleListResponse = {
        status: "success",
        data: articles,
      };
      res.json(response);
    },
  ),
);

router.get(
  "/articles/:slug",
  validate(teacherHelpArticleSlugParamSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<TeacherHelpArticleResponse>) => {
      const schoolId = requireTeacherSchoolId(req);
      const article = db
        .prepare(
          `SELECT
             id,
             slug,
             title,
             summary,
             body_markdown,
             category,
             icon,
             sort_order,
             updated_at
           FROM help_articles
           WHERE slug = ?
             AND is_published = 1
             AND audience IN ('teacher', 'all')
             AND (school_id IS NULL OR school_id = ?)
           LIMIT 1`,
        )
        .get(req.params.slug, schoolId) as TeacherHelpArticle | undefined;

      if (!article) {
        throw new AppError("Help article not found.", 404);
      }

      const response: TeacherHelpArticleResponse = {
        status: "success",
        data: article,
      };
      res.json(response);
    },
  ),
);

export default router;
