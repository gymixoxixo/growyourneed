import { Response, Router } from "express";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  getSecurityPolicy,
  normalizeSecurityPolicy,
} from "../services/security-policy";
import { listScopeSessions, revokeScopeSession } from "../services/sessions";
import { catchAsync } from "../utils/error-handler";
import { securitySettingsSchema } from "../validations";

const router = Router();
router.use(protect);

router.get(
  "/",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    res.json(getSecurityPolicy(req.user.school_id));
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(securitySettingsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const settings = normalizeSecurityPolicy(req.body);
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
  restrictTo("admin"),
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

// ── Active session registry ─────────────────────────────

router.get(
  "/sessions",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sessions = listScopeSessions(req.user, req.sessionId);
    res.json({ status: "success", data: sessions });
  }),
);

router.delete(
  "/sessions/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const revoked = revokeScopeSession(req.user, req.params.id);
    if (!revoked) {
      return res
        .status(404)
        .json({ status: "error", message: "Session not found" });
    }

    res.json({ status: "success" });
  }),
);

export default router;
