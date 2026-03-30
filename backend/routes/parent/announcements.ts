import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

interface AnnouncementRow {
  id: string;
  title: string;
  content: string;
  author_id: string | null;
  author_name: string | null;
  target_audience: string;
  status: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const COLS = `a.id, a.title, a.content, a.author_id, u.name AS author_name,
  a.target_audience, a.status, a.school_id, a.created_at, a.updated_at`;

const router = Router();
router.use(protect);

// GET /api/parent/announcements — published announcements for parents/all
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const announcements = db
      .prepare(
        `SELECT ${COLS}
         FROM announcements a
         LEFT JOIN users u ON a.author_id = u.id
         WHERE a.school_id = ?
           AND a.status = 'published'
           AND (a.target_audience = 'all' OR a.target_audience = 'parents')
         ORDER BY a.created_at DESC`,
      )
      .all(req.user.school_id) as AnnouncementRow[];

    res.json({ status: "success", data: announcements });
  }),
);

export default router;
