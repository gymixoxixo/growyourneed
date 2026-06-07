import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  type ParentAnnouncement,
  type ParentAnnouncementListResponse,
} from "../../../shared/parent-announcements";
import { parentAnnouncementsListSchema } from "../../validations";
import { AppError, catchAsync } from "../../utils/error-handler";

const COLS = `a.id, a.title, a.content, a.author_id, u.name AS author_name,
  a.target_audience, a.status, a.school_id, a.created_at, a.updated_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("parent"));

// GET /api/parent/announcements - published announcements for parents/all
router.get(
  "/",
  validate(parentAnnouncementsListSchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<ParentAnnouncementListResponse>,
    ) => {
      if (!req.user.school_id) {
        throw new AppError("Parent school scope is required.", 403);
      }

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
        .all(req.user.school_id) as ParentAnnouncement[];

      res.json({ status: "success", data: announcements });
    },
  ),
);

export default router;
