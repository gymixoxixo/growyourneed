import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminActivityLog,
  AdminActivityLogCreatePayload,
} from "../../shared/admin-activity-logs";
import {
  adminActivityLogDefaultLimit,
  adminActivityLogDefaultPage,
} from "../../shared/admin-activity-logs";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import type { CountRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  adminActivityLogListSchema,
  auditLogSchema,
} from "../validations";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

const AUDIT_LOG_SELECT = `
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
`;

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped audit log access required", 403);
  }
  return req.user.school_id;
}

function queryString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : undefined;
}

function queryNumber(value: unknown, fallback: number): number {
  return typeof value === "string" ? Number(value) : fallback;
}

function selectAuditLog(id: string, schoolId: string): AdminActivityLog | undefined {
  return db
    .prepare(
      `SELECT ${AUDIT_LOG_SELECT}
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.user_id AND u.school_id = a.school_id
       WHERE a.id = ? AND a.school_id = ?`,
    )
    .get(id, schoolId) as AdminActivityLog | undefined;
}

router.get(
  "/",
  validate(adminActivityLogListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const page = queryNumber(req.query.page, adminActivityLogDefaultPage);
    const limit = queryNumber(req.query.limit, adminActivityLogDefaultLimit);
    const offset = (page - 1) * limit;
    const action = queryString(req.query.action);
    const entityType = queryString(req.query.entity_type);
    const entityId = queryString(req.query.entity_id);
    const userId = queryString(req.query.user_id);
    const search = queryString(req.query.search);

    const whereClauses = ["a.school_id = ?"];
    const params: string[] = [schoolId];

    if (action) {
      whereClauses.push("a.action = ?");
      params.push(action);
    }

    if (entityType) {
      whereClauses.push("a.entity_type = ?");
      params.push(entityType);
    }

    if (entityId) {
      whereClauses.push("a.entity_id = ?");
      params.push(entityId);
    }

    if (userId) {
      whereClauses.push("a.user_id = ?");
      params.push(userId);
    }

    if (search) {
      const pattern = `%${search}%`;
      whereClauses.push(
        `(a.action LIKE ? OR a.entity_type LIKE ? OR a.entity_id LIKE ? OR a.details LIKE ? OR u.name LIKE ?)`,
      );
      params.push(pattern, pattern, pattern, pattern, pattern);
    }

    const whereSql = `WHERE ${whereClauses.join(" AND ")}`;
    const { count: total } = db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM audit_logs a
         LEFT JOIN users u ON u.id = a.user_id AND u.school_id = a.school_id
         ${whereSql}`,
      )
      .get(...params) as CountRow;

    const data = db
      .prepare(
        `SELECT ${AUDIT_LOG_SELECT}
         FROM audit_logs a
         LEFT JOIN users u ON u.id = a.user_id AND u.school_id = a.school_id
         ${whereSql}
         ORDER BY a.created_at DESC
         LIMIT ? OFFSET ?`,
      )
      .all(...params, limit, offset) as AdminActivityLog[];

    res.json({
      status: "success",
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  }),
);

router.post(
  "/",
  validate(auditLogSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { action, entity_type, entity_id, details } =
      req.body as AdminActivityLogCreatePayload;
    const id = uuidv4();

    db.prepare(
      `INSERT INTO audit_logs (
        id, user_id, action, entity_type, entity_id, details, ip_address, school_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      req.user.id,
      action,
      entity_type ?? null,
      entity_id ?? null,
      details ?? null,
      req.ip ?? null,
      schoolId,
    );

    const data = selectAuditLog(id, schoolId);
    if (!data) {
      throw new AppError("Audit log was not created", 500);
    }

    res.status(201).json({
      status: "success",
      data: {
        id: data.id,
        action: data.action,
      },
    });
  }),
);

export default router;
