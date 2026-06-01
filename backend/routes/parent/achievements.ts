import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { listGuardianChildIds } from "../../services/guardian-access";
import { catchAsync } from "../../utils/error-handler";

export interface ParentCertificateRow {
  id: string;
  student_id: string;
  student_name: string | null;
  title: string;
  type: string;
  issue_date: string;
  expiry_date: string | null;
  status: string;
  school_id: string;
  created_at: string;
}

export interface ParentBadgeAwardRow {
  id: string;
  badge_id: string;
  student_id: string;
  student_name: string | null;
  badge_name: string;
  note: string | null;
  school_id: string;
  created_at: string;
}

const router = Router();
router.use(protect);

// GET /api/parent/achievements - certificates and badge awards for linked children.
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const ids = listGuardianChildIds(req.user, "achievements");

    if (ids.length === 0) {
      res.json({ status: "success", data: { certificates: [], badges: [] } });
      return;
    }

    const placeholders = ids.map(() => "?").join(", ");
    const certificates = db
      .prepare(
        `SELECT c.id, c.student_id, s.name AS student_name, c.title, c.type,
                c.issue_date, c.expiry_date, c.status, c.school_id, c.created_at
         FROM certificates c
         INNER JOIN students s
           ON s.id = c.student_id
          AND s.school_id = c.school_id
         WHERE c.student_id IN (${placeholders})
           AND c.school_id = ?
         ORDER BY c.issue_date DESC, c.created_at DESC`,
      )
      .all(...ids, req.user.school_id) as ParentCertificateRow[];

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
         WHERE ba.student_id IN (${placeholders})
           AND ba.school_id = ?
         ORDER BY ba.created_at DESC`,
      )
      .all(...ids, req.user.school_id) as ParentBadgeAwardRow[];

    res.json({ status: "success", data: { certificates, badges } });
  }),
);

export default router;
