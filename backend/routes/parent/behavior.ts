import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { listGuardianChildIds } from "../../services/guardian-access";
import {
  EMPTY_PARENT_BEHAVIOR_SUMMARY,
  type ParentBehaviorListResponse,
  type ParentBehaviorRecord,
  type ParentBehaviorSummary,
} from "../../../shared/parent-behavior";
import { parentBehaviorListSchema } from "../../validations";
import { AppError, catchAsync } from "../../utils/error-handler";

const COLS = `dr.id, dr.student_id, s.name AS student_name, dr.incident_type,
  dr.category, dr.title, dr.description, dr.action_taken, dr.reported_by,
  u.name AS reported_by_name, dr.date, dr.parent_notified, dr.status,
  dr.school_id, dr.created_at, dr.updated_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("parent"));

function isRecentRecord(date: string): boolean {
  const recordDate = new Date(`${date}T00:00:00`);
  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - 30);
  return recordDate.getTime() >= cutoff.getTime();
}

function summarizeParentBehavior(
  records: ParentBehaviorRecord[],
): ParentBehaviorSummary {
  return {
    total: records.length,
    recent_concerns: records.filter(
      (record) =>
        record.category !== "positive" && isRecentRecord(record.date),
    ).length,
    positive_items: records.filter(
      (record) =>
        record.category === "positive" && isRecentRecord(record.date),
    ).length,
    open_items: records.filter((record) => record.status === "open").length,
  };
}

// GET /api/parent/behavior - behavior and engagement reports for linked children
router.get(
  "/",
  validate(parentBehaviorListSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<ParentBehaviorListResponse>) => {
      if (!req.user.school_id) {
        throw new AppError("Parent school scope is required.", 403);
      }

      const ids = listGuardianChildIds(req.user, "behavior");

      if (ids.length === 0) {
        res.json({
          status: "success",
          data: [],
          summary: EMPTY_PARENT_BEHAVIOR_SUMMARY,
        });
        return;
      }

      const childIdMarkers = ids.map(() => "?").join(", ");

      const records = db
        .prepare(
          `SELECT ${COLS}
         FROM discipline_records dr
         LEFT JOIN students s
           ON dr.student_id = s.id
          AND s.school_id = dr.school_id
         LEFT JOIN users u
           ON dr.reported_by = u.id
          AND u.school_id = dr.school_id
         WHERE dr.student_id IN (${childIdMarkers})
           AND dr.school_id = ?
         ORDER BY dr.date DESC, dr.created_at DESC`,
        )
        .all(...ids, req.user.school_id) as ParentBehaviorRecord[];

      res.json({
        status: "success",
        data: records,
        summary: summarizeParentBehavior(records),
      });
    },
  ),
);

export default router;
