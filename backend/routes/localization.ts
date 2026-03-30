import { Response, Router } from "express";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { catchAsync } from "../utils/error-handler";
import { settingsSchema } from "../validations";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const rows = db
      .prepare(
        "SELECT key, value FROM settings WHERE school_id = ? AND key LIKE 'localization_%'",
      )
      .all(req.user.school_id) as { key: string; value: string }[];

    const settings: Record<string, string> = {
      timezone: "UTC",
      date_format: "YYYY-MM-DD",
      currency: "USD",
      language: "English",
    };

    rows.forEach((row) => {
      const field = row.key.replace("localization_", "");
      settings[field] = row.value;
    });

    res.json(settings);
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(settingsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const settings = req.body;
    const stmt = db.prepare(
      "INSERT OR REPLACE INTO settings (key, value, school_id) VALUES (?, ?, ?)",
    );

    Object.entries(settings).forEach(([key, value]) => {
      stmt.run(`localization_${key}`, String(value), req.user.school_id);
    });

    res.json({ status: "success" });
  }),
);

export default router;
