import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

interface ParentBehaviorRow {
  id: string;
  student_id: string;
  student_name: string | null;
  incident_type: string;
  category: string;
  title: string;
  description: string | null;
  action_taken: string | null;
  reported_by: string | null;
  reported_by_name: string | null;
  date: string;
  parent_notified: number;
  status: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface ParentBehaviorSummary {
  total: number;
  recent_concerns: number;
  positive_items: number;
  open_items: number;
}

const COLS = `dr.id, dr.student_id, s.name AS student_name, dr.incident_type,
  dr.category, dr.title, dr.description, dr.action_taken, dr.reported_by,
  u.name AS reported_by_name, dr.date, dr.parent_notified, dr.status,
  dr.school_id, dr.created_at, dr.updated_at`;

const EMPTY_SUMMARY: ParentBehaviorSummary = {
  total: 0,
  recent_concerns: 0,
  positive_items: 0,
  open_items: 0,
};

const router = Router();
router.use(protect);

function isRecentRecord(date: string) {
  const recordDate = new Date(`${date}T00:00:00`);
  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - 30);
  return recordDate.getTime() >= cutoff.getTime();
}

// GET /api/parent/behavior - recent behavior and engagement reports for linked children
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const children = db
      .prepare(
        "SELECT id FROM students WHERE parent_email = ? AND school_id = ?",
      )
      .all(req.user.email, req.user.school_id) as { id: string }[];

    if (children.length === 0) {
      res.json({ status: "success", data: [], summary: EMPTY_SUMMARY });
      return;
    }

    const ids = children.map((child) => child.id);
    const placeholders = ids.map(() => "?").join(", ");

    const records = db
      .prepare(
        `SELECT ${COLS}
         FROM discipline_records dr
         LEFT JOIN students s ON dr.student_id = s.id
         LEFT JOIN users u ON dr.reported_by = u.id
         WHERE dr.student_id IN (${placeholders}) AND dr.school_id = ?
         ORDER BY dr.date DESC, dr.created_at DESC`,
      )
      .all(...ids, req.user.school_id) as ParentBehaviorRow[];

    const summary: ParentBehaviorSummary = {
      total: records.length,
      recent_concerns: records.filter(
        (record) => record.category !== "positive" && isRecentRecord(record.date),
      ).length,
      positive_items: records.filter(
        (record) => record.category === "positive" && isRecentRecord(record.date),
      ).length,
      open_items: records.filter((record) => record.status === "open").length,
    };

    res.json({ status: "success", data: records, summary });
  }),
);

export default router;
