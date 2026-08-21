import { type Response, Router } from "express";
import db from "../../db";
import type { AuthRequest } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import type { IndividualHelpArticleRow, IndividualHelpCategoryRow } from "../../types/individual";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  individualHelpArticleQuerySchema,
  individualHelpArticleSlugParamSchema,
} from "../../validations";

const router = Router();

interface HelpArticleQueryFilters {
  query: string;
  category: string;
  searchPattern: string;
}

const getHelpArticleFilters = (req: AuthRequest): HelpArticleQueryFilters => {
  const query = String(req.query.q ?? "")
    .trim()
    .toLowerCase();
  const category = String(req.query.category ?? "")
    .trim()
    .toLowerCase();

  return {
    query,
    category,
    searchPattern: query ? `%${query}%` : "",
  };
};

router.get(
  "/help/categories",
  catchAsync(async (_req: AuthRequest, res: Response) => {
    const categories = db
      .prepare(
        `SELECT
           category,
           COUNT(*) AS article_count,
           MAX(updated_at) AS updated_at
         FROM help_articles
         WHERE is_published = 1
           AND audience IN ('individual', 'all')
           AND school_id IS NULL
         GROUP BY category
         ORDER BY category ASC`,
      )
      .all() as IndividualHelpCategoryRow[];

    res.json({
      status: "success",
      data: categories,
    });
  }),
);

router.get(
  "/help/articles",
  validate(individualHelpArticleQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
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
           AND audience IN ('individual', 'all')
           AND school_id IS NULL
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
        filters.category,
        filters.category,
        filters.query,
        filters.searchPattern,
        filters.searchPattern,
        filters.searchPattern,
        filters.searchPattern,
      ) as IndividualHelpArticleRow[];

    res.json({
      status: "success",
      data: articles,
    });
  }),
);

router.get(
  "/help/articles/:slug",
  validate(individualHelpArticleSlugParamSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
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
           AND audience IN ('individual', 'all')
           AND school_id IS NULL
         LIMIT 1`,
      )
      .get(req.params.slug) as IndividualHelpArticleRow | undefined;

    if (!article) {
      throw new AppError("Help article not found.", 404);
    }

    res.json({
      status: "success",
      data: article,
    });
  }),
);

export default router;
