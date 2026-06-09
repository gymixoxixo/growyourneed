import { type Response, Router } from "express";
import type { PlatformSuccessResponse, SessionRegistryEntry } from "../../shared/platform";
import type {
  SchoolLoginHistoryEntry,
  SchoolLoginHistoryResponse,
  SchoolSecuritySettings,
  SchoolSecuritySettingsResponse,
  SchoolSettingsStatusResponse,
} from "../../shared/school-settings";
import { qAll } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { type SchoolSettingInput, upsertSchoolSettings } from "../services/school-settings";
import { getSecurityPolicyForSchool, normalizeSecurityPolicy } from "../services/security-policy";
import { listScopeSessions, revokeScopeSession } from "../services/sessions";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  securityLoginHistoryReadSchema,
  securitySessionIdSchema,
  securitySessionListSchema,
  securitySettingsReadSchema,
  securitySettingsSchema,
} from "../validations";

const router = Router();
router.use(protect);

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School context is required", 403);
  }
  return req.user.school_id;
}

router.get(
  "/",
  restrictTo("admin"),
  validate(securitySettingsReadSchema),
  catchAsync(async (req: AuthRequest, res: Response<SchoolSecuritySettingsResponse>) => {
    const schoolId = requireSchoolId(req);
    const policy = await getSecurityPolicyForSchool(schoolId);
    res.json({ status: "success", data: policy });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(securitySettingsSchema),
  catchAsync(async (req: AuthRequest, res: Response<SchoolSettingsStatusResponse>) => {
    const schoolId = requireSchoolId(req);
    const settings = normalizeSecurityPolicy(req.body as Partial<SchoolSecuritySettings>);
    const rows: SchoolSettingInput[] = [];

    for (const [key, value] of Object.entries(settings)) {
      rows.push({ key: `security_${key}`, value: String(value) });
    }

    await upsertSchoolSettings(schoolId, rows);

    res.json({ status: "success" });
  }),
);

router.get(
  "/login-history",
  restrictTo("admin"),
  validate(securityLoginHistoryReadSchema),
  catchAsync(async (req: AuthRequest, res: Response<SchoolLoginHistoryResponse>) => {
    const schoolId = requireSchoolId(req);
    const logs = await qAll<SchoolLoginHistoryEntry>(
      `SELECT id, user_id, action, details, ip_address, created_at
         FROM audit_logs
         WHERE school_id = ? AND action IN ('LOGIN', 'LOGIN_FAILED', 'LOGOUT')
         ORDER BY created_at DESC LIMIT 50`,
      [schoolId],
    );
    res.json({ status: "success", data: logs });
  }),
);

router.get(
  "/sessions",
  validate(securitySessionListSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<PlatformSuccessResponse<SessionRegistryEntry[]>>) => {
      const sessions = await listScopeSessions(req.user, req.sessionId);
      res.json({ status: "success", data: sessions });
    },
  ),
);

router.delete(
  "/sessions/:id",
  validate(securitySessionIdSchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<SchoolSettingsStatusResponse | { status: "error"; message: string }>,
    ) => {
      const revoked = await revokeScopeSession(req.user, req.params.id);
      if (!revoked) {
        return res.status(404).json({ status: "error", message: "Session not found" });
      }

      res.json({ status: "success" });
    },
  ),
);

export default router;
