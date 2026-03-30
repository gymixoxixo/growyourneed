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
        "SELECT key, value FROM settings WHERE school_id = ? AND key LIKE 'security_%'",
      )
      .all(req.user.school_id) as { key: string; value: string }[];

    const settings: Record<string, string | number | boolean> = {
      password_expiry_days: 90,
      session_timeout_minutes: 30,
      min_password_length: 8,
      require_uppercase: true,
      require_numbers: true,
      max_login_attempts: 5,
      lockout_duration_minutes: 15,
    };

    rows.forEach((row) => {
      const field = row.key.replace("security_", "");
      let value: string | number | boolean = row.value;
      if (value === "true") value = true;
      if (value === "false") value = false;
      if (
        !isNaN(Number(value)) &&
        typeof value === "string" &&
        value.trim() !== ""
      )
        value = Number(value);
      settings[field] = value;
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
      stmt.run(`security_${key}`, String(value), req.user.school_id);
    });

    res.json({ status: "success" });
  }),
);

// ── Login history (from audit_logs) ─────────────────────────

router.get(
  "/login-history",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const logs = db
      .prepare(
        `SELECT id, user_id, action, details, ip_address, created_at
     FROM audit_logs
     WHERE school_id = ? AND action IN ('LOGIN', 'LOGIN_FAILED', 'LOGOUT')
     ORDER BY created_at DESC LIMIT 50`,
      )
      .all(req.user.school_id);
    res.json({ status: "success", data: logs });
  }),
);

// ── Active sessions placeholder ─────────────────────────────

router.get(
  "/sessions",
  catchAsync(async (req: AuthRequest, res: Response) => {
    // Since we use stateless JWTs, we derive active sessions from recent logins
    const sessions = db
      .prepare(
        `SELECT al.user_id, u.email, u.name, al.ip_address, al.created_at as last_login
     FROM audit_logs al
     JOIN users u ON u.id = al.user_id
     WHERE al.school_id = ? AND al.action = 'LOGIN'
     AND al.created_at >= datetime('now', '-24 hours')
     ORDER BY al.created_at DESC`,
      )
      .all(req.user.school_id);
    res.json({ status: "success", data: sessions });
  }),
);

export default router;
