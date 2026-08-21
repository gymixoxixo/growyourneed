import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminActivityLog,
  AdminActivityLogCreatePayload,
} from "../../shared/admin-activity-logs";
import {
  adminActivityLogDefaultLimit,
  adminActivityLogDefaultPage,
} from "../../shared/admin-activity-logs";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { adminActivityLogListSchema, auditLogSchema } from "../validations";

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

interface CountRow {
  count: number | string;
}

interface AuditLogListQueryParts {
  page: number;
  limit: number;
  offset: number;
  whereSql: string;
  params: string[];
}

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped audit log access required", 403);
  }
  return req.user.school_id;
}

function queryString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

function queryNumber(value: unknown, fallback: number): number {
  return typeof value === "string" ? Number(value) : fallback;
}

function buildAuditLogListQuery(req: AuthRequest, schoolId: string): AuditLogListQueryParts {
  const page = queryNumber(req.query.page, adminActivityLogDefaultPage);
  const limit = queryNumber(req.query.limit, adminActivityLogDefaultLimit);
  const whereClauses = ["a.school_id = ?"];
  const params: string[] = [schoolId];
  const filters = {
    action: queryString(req.query.action),
    entityType: queryString(req.query.entity_type),
    entityId: queryString(req.query.entity_id),
    userId: queryString(req.query.user_id),
    search: queryString(req.query.search),
  };

  if (filters.action) {
    whereClauses.push("a.action = ?");
    params.push(filters.action);
  }
  if (filters.entityType) {
    whereClauses.push("a.entity_type = ?");
    params.push(filters.entityType);
  }
  if (filters.entityId) {
    whereClauses.push("a.entity_id = ?");
    params.push(filters.entityId);
  }
  if (filters.userId) {
    whereClauses.push("a.user_id = ?");
    params.push(filters.userId);
  }
  if (filters.search) {
    const pattern = `%${filters.search}%`;
    whereClauses.push(
      `(a.action LIKE ? OR a.entity_type LIKE ? OR a.entity_id LIKE ? OR a.details LIKE ? OR u.name LIKE ?)`,
    );
    params.push(pattern, pattern, pattern, pattern, pattern);
  }

  return {
    page,
    limit,
    offset: (page - 1) * limit,
    whereSql: `WHERE ${whereClauses.join(" AND ")}`,
    params,
  };
}

function toNumber(value: number | string | null | undefined, label: string): number {
  const numericValue = Number(value ?? 0);
  if (!Number.isFinite(numericValue)) {
    throw new AppError(`${label} is invalid`, 422);
  }
  return numericValue;
}

async function selectAuditLog(id: string, schoolId: string): Promise<AdminActivityLog | undefined> {
  return qGet<AdminActivityLog>(
    `SELECT ${AUDIT_LOG_SELECT}
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.user_id AND u.school_id = a.school_id
       WHERE a.id = ? AND a.school_id = ?`,
    [id, schoolId],
  );
}

router.get(
  "/",
  validate(adminActivityLogListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { page, limit, offset, whereSql, params } = buildAuditLogListQuery(req, schoolId);
    const countRow = await qGet<CountRow>(
      `SELECT COUNT(*) AS count
         FROM audit_logs a
         LEFT JOIN users u ON u.id = a.user_id AND u.school_id = a.school_id
         ${whereSql}`,
      params,
    );
    const total = toNumber(countRow?.count, "Audit log total");

    const data = await qAll<AdminActivityLog>(
      `SELECT ${AUDIT_LOG_SELECT}
         FROM audit_logs a
         LEFT JOIN users u ON u.id = a.user_id AND u.school_id = a.school_id
         ${whereSql}
         ORDER BY a.created_at DESC
         LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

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
    const { action, entity_type, entity_id, details } = req.body as AdminActivityLogCreatePayload;
    const id = uuidv4();

    await qRun(
      `INSERT INTO audit_logs (
        id, user_id, action, entity_type, entity_id, details, ip_address, school_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        req.user.id,
        action,
        entity_type ?? null,
        entity_id ?? null,
        details ?? null,
        req.ip ?? null,
        schoolId,
      ],
    );

    const data = await selectAuditLog(id, schoolId);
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
