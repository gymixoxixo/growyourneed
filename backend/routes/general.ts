import { Response, Router } from "express";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { catchAsync } from "../utils/error-handler";
import { preferencesSchema, settingsSchema } from "../validations";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const rows = db
      .prepare(
        "SELECT key, value FROM settings WHERE school_id = ? AND key LIKE 'general_%'",
      )
      .all(req.user.school_id) as { key: string; value: string }[];

    const settings: Record<string, string | number | boolean> = {
      contact_email: "admin@school.edu",
      phone_number: "",
      address: "",
      academic_year: "2023-2024",
    };

    rows.forEach((row) => {
      const field = row.key.replace("general_", "");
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
      stmt.run(`general_${key}`, String(value), req.user.school_id);
    });

    res.json({ status: "success" });
  }),
);

// ── User preferences (per-user, not per-school) ────────────

router.get(
  "/preferences",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const rows = db
      .prepare(
        "SELECT key, value FROM settings WHERE school_id = ? AND key LIKE ?",
      )
      .all(req.user.school_id, `prefs_${req.user.id}_%`) as {
      key: string;
      value: string;
    }[];

    const prefs: Record<string, string | number | boolean> = {
      notifications: true,
      compact_mode: false,
      theme: "light",
    };

    rows.forEach((row) => {
      const field = row.key.replace(`prefs_${req.user.id}_`, "");
      let val: string | boolean = row.value;
      if (val === "true") val = true;
      if (val === "false") val = false;
      prefs[field] = val;
    });

    res.json({ status: "success", data: prefs });
  }),
);

router.post(
  "/preferences",
  validate(preferencesSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const allowed = ["notifications", "compact_mode", "theme"];
    const stmt = db.prepare(
      "INSERT OR REPLACE INTO settings (key, value, school_id) VALUES (?, ?, ?)",
    );

    Object.entries(req.body).forEach(([key, value]) => {
      if (allowed.includes(key)) {
        stmt.run(
          `prefs_${req.user.id}_${key}`,
          String(value),
          req.user.school_id,
        );
      }
    });

    res.json({ status: "success" });
  }),
);

export default router;
