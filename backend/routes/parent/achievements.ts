import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { listGuardianChildIds } from "../../services/guardian-access";
import {
  EMPTY_PARENT_ACHIEVEMENTS,
  type ParentAchievementsResponse,
  type ParentBadgeAward,
  type ParentCertificate,
} from "../../../shared/parent-achievements";
import { parentAchievementsListSchema } from "../../validations";
import { AppError, catchAsync } from "../../utils/error-handler";

const router = Router();
router.use(protect);
router.use(restrictTo("parent"));

// GET /api/parent/achievements - certificates and badge awards for linked children.
router.get(
  "/",
  validate(parentAchievementsListSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<ParentAchievementsResponse>) => {
      if (!req.user.school_id) {
        throw new AppError("Parent school scope is required.", 403);
      }

      const ids = listGuardianChildIds(req.user, "achievements");

      if (ids.length === 0) {
        res.json({
          status: "success",
          data: EMPTY_PARENT_ACHIEVEMENTS,
        });
        return;
      }

      const childIdMarkers = ids.map(() => "?").join(", ");
      const certificates = db
        .prepare(
          `SELECT c.id, c.student_id, s.name AS student_name, c.title, c.type,
                c.issue_date, c.expiry_date, c.status, c.school_id, c.created_at
         FROM certificates c
         INNER JOIN students s
           ON s.id = c.student_id
          AND s.school_id = c.school_id
         WHERE c.student_id IN (${childIdMarkers})
           AND c.school_id = ?
         ORDER BY c.issue_date DESC, c.created_at DESC`,
        )
        .all(...ids, req.user.school_id) as ParentCertificate[];

      const badges = db
        .prepare(
          `SELECT ba.id, ba.badge_id, ba.student_id, s.name AS student_name,
                b.name AS badge_name, ba.note, ba.school_id, ba.created_at
         FROM badge_awards ba
         INNER JOIN badges b
           ON b.id = ba.badge_id
          AND b.school_id = ba.school_id
         INNER JOIN students s
           ON s.id = ba.student_id
          AND s.school_id = ba.school_id
         WHERE ba.student_id IN (${childIdMarkers})
           AND ba.school_id = ?
         ORDER BY ba.created_at DESC`,
        )
        .all(...ids, req.user.school_id) as ParentBadgeAward[];

      res.json({ status: "success", data: { certificates, badges } });
    },
  ),
);

export default router;
