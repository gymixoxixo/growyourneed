import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminServiceHour,
  AdminServiceHourCreatePayload,
  AdminServiceHourLeaderboardEntry,
  AdminServiceHourUserType,
} from "../../../shared/admin-volunteer-hours";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  serviceHourCreateSchema,
  serviceHourIdSchema,
  serviceHourLeaderboardSchema,
  serviceHourListSchema,
} from "../../validations";

const SERVICE_HOUR_COLUMNS = `
  h.id, h.user_id, h.user_type, h.activity, h.hours, h.activity_date,
  h.verified, h.verified_by, h.notes, h.school_id, h.created_at,
  u.name AS user_name, verifier.name AS verified_by_name
`;

type DbServiceHour = Omit<AdminServiceHour, "hours" | "verified"> & {
  hours: number | string;
  verified: number | string;
};

type DbServiceHourLeaderboardEntry = Omit<
  AdminServiceHourLeaderboardEntry,
  "activity_count" | "total_hours"
> & {
  activity_count: number | string;
  total_hours: number | string;
};

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "staff"));

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function normalizeOptionalText(value: string | undefined) {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function resolveVerifiedFilter(value: unknown) {
  if (value === "true" || value === "1") return 1;
  if (value === "false" || value === "0") return 0;
  return null;
}

function toNumber(value: number | string): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function normalizeServiceHour(row: DbServiceHour): AdminServiceHour {
  return {
    ...row,
    hours: toNumber(row.hours),
    verified: toNumber(row.verified),
  };
}

function normalizeOptionalServiceHour(
  row: DbServiceHour | undefined,
): AdminServiceHour | undefined {
  return row ? normalizeServiceHour(row) : undefined;
}

function normalizeLeaderboardEntry(
  row: DbServiceHourLeaderboardEntry,
): AdminServiceHourLeaderboardEntry {
  return {
    ...row,
    activity_count: toNumber(row.activity_count),
    total_hours: toNumber(row.total_hours),
  };
}

async function assertUserBelongsToSchool(
  userId: string,
  userType: AdminServiceHourUserType,
  schoolId: string,
): Promise<void> {
  const user = await qGet<{ id: string }>(
    "SELECT id FROM users WHERE id = ? AND school_id = ? AND role = ?",
    [userId, schoolId, userType],
  );
  if (!user) {
    throw new AppError("User not found", 404);
  }
}

async function getServiceHour(id: string, schoolId: string): Promise<AdminServiceHour | undefined> {
  return normalizeOptionalServiceHour(
    await qGet<DbServiceHour>(
      `SELECT ${SERVICE_HOUR_COLUMNS}
       FROM service_hours h
       INNER JOIN users u
         ON u.id = h.user_id
        AND u.school_id = h.school_id
       LEFT JOIN users verifier
         ON verifier.id = h.verified_by
        AND verifier.school_id = h.school_id
       WHERE h.id = ? AND h.school_id = ?`,
      [id, schoolId],
    ),
  );
}

router.get(
  "/",
  validate(serviceHourListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const userType = typeof req.query.user_type === "string" ? req.query.user_type : "";
    const userId = typeof req.query.user_id === "string" ? req.query.user_id : "";
    const verified = resolveVerifiedFilter(req.query.verified);

    let sql = `SELECT ${SERVICE_HOUR_COLUMNS}
               FROM service_hours h
               INNER JOIN users u
                 ON u.id = h.user_id
                AND u.school_id = h.school_id
               LEFT JOIN users verifier
                 ON verifier.id = h.verified_by
                AND verifier.school_id = h.school_id
               WHERE h.school_id = ?`;
    const params: Array<string | number> = [schoolId];

    if (userType) {
      sql += " AND h.user_type = ?";
      params.push(userType);
    }
    if (userId) {
      sql += " AND h.user_id = ?";
      params.push(userId);
    }
    if (verified !== null) {
      sql += " AND h.verified = ?";
      params.push(verified);
    }

    sql += " ORDER BY h.activity_date DESC, h.created_at DESC";
    const rows = await qAll<DbServiceHour>(sql, params);
    const hours = rows.map(normalizeServiceHour);
    res.json({ status: "success", data: hours });
  }),
);

router.get(
  "/leaderboard",
  validate(serviceHourLeaderboardSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const board = (
      await qAll<DbServiceHourLeaderboardEntry>(
        `SELECT
           h.user_id,
           h.user_type,
           u.name AS user_name,
           SUM(h.hours) AS total_hours,
           COUNT(*) AS activity_count
         FROM service_hours h
         INNER JOIN users u
           ON u.id = h.user_id
          AND u.school_id = h.school_id
         WHERE h.school_id = ? AND h.verified = 1
         GROUP BY h.user_id, h.user_type, u.name
         ORDER BY total_hours DESC, activity_count DESC
         LIMIT 20`,
        [schoolId],
      )
    ).map(normalizeLeaderboardEntry);
    res.json({ status: "success", data: board });
  }),
);

router.post(
  "/",
  validate(serviceHourCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { user_id, user_type, activity, hours, activity_date, notes } =
      req.body as AdminServiceHourCreatePayload;

    await assertUserBelongsToSchool(user_id, user_type, schoolId);

    const id = uuidv4();
    await qRun(
      `INSERT INTO service_hours (
         id, user_id, user_type, activity, hours, activity_date, notes,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        user_id,
        user_type,
        activity.trim(),
        hours,
        activity_date,
        normalizeOptionalText(notes),
        schoolId,
      ],
    );

    const record = await getServiceHour(id, schoolId);
    if (!record) throw new AppError("Service hour record could not be loaded", 500);
    res.status(201).json({ status: "success", data: record });
  }),
);

router.patch(
  "/:id/verify",
  validate(serviceHourIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getServiceHour(req.params.id, schoolId);
    if (!existing) throw new AppError("Record not found", 404);

    await qRun(
      `UPDATE service_hours
       SET verified = 1, verified_by = ?
       WHERE id = ? AND school_id = ?`,
      [req.user.id, req.params.id, schoolId],
    );

    const record = await getServiceHour(req.params.id, schoolId);
    if (!record) throw new AppError("Service hour record could not be loaded", 500);
    res.json({ status: "success", data: record });
  }),
);

router.delete(
  "/:id",
  validate(serviceHourIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getServiceHour(req.params.id, schoolId);
    if (!existing) throw new AppError("Record not found", 404);

    await qRun("DELETE FROM service_hours WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
