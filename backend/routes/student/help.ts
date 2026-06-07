import { Response, Router } from "express";
import type {
  StudentHelpArticle,
  StudentHelpArticleListResponse,
  StudentHelpArticleResponse,
  StudentHelpCategoriesResponse,
  StudentHelpCategorySummary,
} from "../../../shared/student-help";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { requireStudentSchoolId } from "../../utils/student-identity";
import {
  studentHelpArticleQuerySchema,
  studentHelpArticleSlugParamSchema,
  studentHelpCategoriesQuerySchema,
} from "../../validations";

interface HelpArticleQueryFilters {
  query: string;
  category: string;
  searchPattern: string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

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
  validate(studentHelpCategoriesQuerySchema),
  catchAsync(
    async (req: AuthRequest, res: Response<StudentHelpCategoriesResponse>) => {
      const schoolId = requireStudentSchoolId(req);
      const categories = db
        .prepare(
          `SELECT
           category,
           COUNT(*) AS article_count,
           MAX(updated_at) AS updated_at
         FROM help_articles
         WHERE is_published = 1
           AND audience IN ('student', 'all')
           AND (school_id IS NULL OR school_id = ?)
         GROUP BY category
         ORDER BY category ASC`,
        )
        .all(schoolId) as StudentHelpCategorySummary[];

      const response: StudentHelpCategoriesResponse = {
        status: "success",
        data: categories,
      };
      res.json(response);
    },
  ),
);

router.get(
  "/articles",
  validate(studentHelpArticleQuerySchema),
  catchAsync(
    async (req: AuthRequest, res: Response<StudentHelpArticleListResponse>) => {
      const schoolId = requireStudentSchoolId(req);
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
           AND audience IN ('student', 'all')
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
        ) as StudentHelpArticle[];

      const response: StudentHelpArticleListResponse = {
        status: "success",
        data: articles,
      };
      res.json(response);
    },
  ),
);

router.get(
  "/articles/:slug",
  validate(studentHelpArticleSlugParamSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<StudentHelpArticleResponse>) => {
      const schoolId = requireStudentSchoolId(req);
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
           AND audience IN ('student', 'all')
           AND (school_id IS NULL OR school_id = ?)
         LIMIT 1`,
        )
        .get(req.params.slug, schoolId) as StudentHelpArticle | undefined;

      if (!article) {
        throw new AppError("Help article not found.", 404);
      }

      const response: StudentHelpArticleResponse = {
        status: "success",
        data: article,
      };
      res.json(response);
    },
  ),
);

export default router;
