import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";
import type { IndividualHelpArticleRow } from "../../types/individual";

const router = Router();

router.get(
  "/help/articles",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const query = String(req.query.q || "").trim().toLowerCase();
    const category = String(req.query.category || "").trim().toLowerCase();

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
         ORDER BY category ASC, sort_order ASC, title ASC`,
      )
      .all() as IndividualHelpArticleRow[];

    const filtered = articles.filter((article) => {
      if (category && article.category.toLowerCase() !== category) {
        return false;
      }

      if (!query) return true;

      return [article.title, article.summary, article.body_markdown, article.category]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query);
    });

    res.json({
      status: "success",
      data: filtered,
    });
  }),
);

export default router;
