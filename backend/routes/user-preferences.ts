import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect } from "../middleware/auth";
import { catchAsync } from "../utils/error-handler";

const router = Router();
router.use(protect);

const USER_PREFERENCE_COLUMNS =
  "id, user_id, category, preferences, school_id, created_at, updated_at";

interface UserPrefRow {
  id: string;
  user_id: string;
  category: string;
  preferences: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const ALLOWED_CATEGORIES = [
  "teacher_preferences",
  "teacher_notifications",
  "teacher_sla_policies",
  "teacher_sla_escalation_rules",
  "teacher_messages_appearance",
  "teacher_message_notifications",
  "teacher_legal_templates",
  "teacher_email_templates",
  "teacher_message_defaults",
  "teacher_comment_bank",
  "teacher_ai_preferences",
  "student_preferences",
  "student_notifications",
  "parent_preferences",
  "parent_notifications",
] as const;

type PreferenceCategory = (typeof ALLOWED_CATEGORIES)[number];

// GET /api/user-preferences/:category
router.get(
  "/:category",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const category = req.params.category as string;
    if (!ALLOWED_CATEGORIES.includes(category as PreferenceCategory)) {
      res
        .status(400)
        .json({ status: "error", message: "Invalid preference category" });
      return;
    }

    const row = db
      .prepare(
        `SELECT ${USER_PREFERENCE_COLUMNS} FROM user_preferences WHERE user_id = ? AND category = ? AND school_id = ?`,
      )
      .get(req.user.id, category, req.user.school_id) as
      | UserPrefRow
      | undefined;

    const data = row
      ? (JSON.parse(row.preferences) as Record<
          string,
          string | number | boolean
        >)
      : null;
    res.json({ status: "success", data });
  }),
);

// PUT /api/user-preferences/:category
router.put(
  "/:category",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const category = req.params.category as string;
    if (!ALLOWED_CATEGORIES.includes(category as PreferenceCategory)) {
      res
        .status(400)
        .json({ status: "error", message: "Invalid preference category" });
      return;
    }

    const prefsJson = JSON.stringify(req.body.preferences);
    const existing = db
      .prepare(
        "SELECT id FROM user_preferences WHERE user_id = ? AND category = ? AND school_id = ?",
      )
      .get(req.user.id, category, req.user.school_id) as
      | { id: string }
      | undefined;

    if (existing) {
      db.prepare(
        "UPDATE user_preferences SET preferences = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      ).run(prefsJson, existing.id);
    } else {
      const id = uuidv4();
      db.prepare(
        "INSERT INTO user_preferences (id, user_id, category, preferences, school_id) VALUES (?, ?, ?, ?, ?)",
      ).run(id, req.user.id, category, prefsJson, req.user.school_id);
    }

    res.json({ status: "success" });
  }),
);

export default router;
