import { Response, Router } from "express";
import type { AdminActivityLog } from "../../shared/admin-activity-logs";
import { adminActivityLogRecentDefaultLimit } from "../../shared/admin-activity-logs";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { adminRecentActivityLogSchema } from "../validations";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped audit log access required", 403);
  }
  return req.user.school_id;
}

function queryNumber(value: unknown, fallback: number): number {
  return typeof value === "string" ? Number(value) : fallback;
}

router.get(
  "/",
  validate(adminRecentActivityLogSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const limit = queryNumber(
      req.query.limit,
      adminActivityLogRecentDefaultLimit,
    );
    const data = db
      .prepare(
        `SELECT
          a.id,
          a.user_id,
          a.action,
          a.entity_type,
          a.entity_id,
          a.details,
          a.ip_address,
          a.school_id,
          a.created_at,
          u.name AS user_name
         FROM audit_logs a
         LEFT JOIN users u ON u.id = a.user_id AND u.school_id = a.school_id
         WHERE a.school_id = ?
         ORDER BY a.created_at DESC
         LIMIT ?`,
      )
      .all(schoolId, limit) as AdminActivityLog[];

    res.json({ status: "success", data });
  }),
);

export default router;
