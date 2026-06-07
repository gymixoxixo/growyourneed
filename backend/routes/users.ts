import bcrypt from "bcryptjs";
import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import {
  AdminSchoolUser,
  AdminSchoolUserCreatePayload,
  AdminSchoolRolePermissionsData,
  AdminSchoolUserUpdatePayload,
  adminSchoolPermissionGroups,
  adminSchoolRolePermissions,
  adminSchoolUserRoles,
} from "../../shared/admin-users";
import { qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { assertPasswordMeetsPolicy } from "../services/security-policy";
import { validate } from "../middleware/validate";
import type { CountRow, EmailRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  resetUserPasswordSchema,
  userRolePermissionsSchema,
  userIdSchema,
  updateUserSchema,
  userListQuerySchema,
  userSchema,
} from "../validations";

const USER_COLUMNS =
  "id, email, role, name, phone, school_id, email_verified, created_at, updated_at";
const SCHOOL_MANAGED_ROLE_LIST = adminSchoolUserRoles
  .map((role) => `'${role}'`)
  .join(", ");

const USER_SORT_COLUMNS = {
  name: "name",
  email: "email",
  role: "role",
  created_at: "created_at",
} as const;
type SortColumn = keyof typeof USER_SORT_COLUMNS;

function isUserSortColumn(value: unknown): value is SortColumn {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(USER_SORT_COLUMNS, value)
  );
}

function resolveUserSortColumn(sortBy: unknown): (typeof USER_SORT_COLUMNS)[SortColumn] {
  return isUserSortColumn(sortBy)
    ? USER_SORT_COLUMNS[sortBy]
    : USER_SORT_COLUMNS.created_at;
}

function requireSchoolId(req: AuthRequest): string {
  const schoolId = req.user.school_id;
  if (!schoolId) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return schoolId;
}

function normalizeOptionalText(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function hasOwnField<T extends object>(
  value: T,
  key: keyof T,
): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

async function getManagedSchoolUser(
  id: string,
  schoolId: string,
): Promise<AdminSchoolUser | undefined> {
  return qGet<AdminSchoolUser>(
    `SELECT ${USER_COLUMNS} FROM users
     WHERE id = ? AND school_id = ? AND role IN (${SCHOOL_MANAGED_ROLE_LIST})`,
    [id, schoolId],
  );
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

// ── List users (paginated, filterable, sortable) ────
router.get(
  "/",
  validate(userListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const role = req.query.role as AdminSchoolUser["role"] | undefined;
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 25;
    const sortBy = resolveUserSortColumn(req.query.sortBy);
    const sortDir = req.query.sortDir === "asc" ? "ASC" : "DESC";
    const offset = (page - 1) * limit;

    let whereClause = role
      ? "WHERE school_id = ? AND role = ?"
      : `WHERE school_id = ? AND role IN (${SCHOOL_MANAGED_ROLE_LIST})`;
    const params: (string | number)[] = [schoolId];

    if (role) {
      params.push(role);
    }
    if (search) {
      whereClause += " AND (name LIKE ? OR email LIKE ?)";
      params.push(`%${search}%`, `%${search}%`);
    }

    const countRow = await qGet<CountRow>(
      `SELECT COUNT(*) as count FROM users ${whereClause}`,
      params,
    );
    const total = Number(countRow?.count || 0);

    const data = await qAll<AdminSchoolUser>(
      `SELECT ${USER_COLUMNS} FROM users ${whereClause} ORDER BY ${sortBy} ${sortDir} LIMIT ? OFFSET ?`,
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

// ── Get single user ─────────────────────────────────
router.get(
  "/role-permissions",
  validate(userRolePermissionsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    requireSchoolId(req);
    const data: AdminSchoolRolePermissionsData = {
      groups: adminSchoolPermissionGroups,
      roles: adminSchoolRolePermissions,
    };
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(userIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const data = await getManagedSchoolUser(req.params.id, schoolId);
    if (!data) return next(new AppError("User not found", 404));
    res.json({ status: "success", data });
  }),
);

// ── Create user ─────────────────────────────────────
router.post(
  "/",
  validate(userSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const { email, password, role, name, phone } =
      req.body as AdminSchoolUserCreatePayload;
    const normalizedPhone = normalizeOptionalText(phone);

    const existing = await qGet<EmailRow>(
      "SELECT email FROM users WHERE email = ?",
      [email],
    );
    if (existing) {
      return next(new AppError("A user with this email already exists", 409));
    }

    assertPasswordMeetsPolicy(password, schoolId);
    const id = uuidv4();
    const hashedPassword = await bcrypt.hash(password, 10);

    await qRun(
      "INSERT INTO users (id, email, password, role, name, phone, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        id,
        email,
        hashedPassword,
        role,
        name,
        normalizedPhone,
        schoolId,
      ],
    );

    await qRun(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        uuidv4(),
        req.user.id,
        "CREATE",
        "USER",
        id,
        `Created user ${email} with role ${role}`,
        schoolId,
      ],
    );

    const user = await getManagedSchoolUser(id, schoolId);

    res.status(201).json({ status: "success", data: user });
  }),
);

// ── Update user ─────────────────────────────────────
router.put(
  "/:id",
  validate(updateUserSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existingUser = await getManagedSchoolUser(req.params.id, schoolId);
    if (!existingUser) return next(new AppError("User not found", 404));

    const payload = req.body as Omit<AdminSchoolUserUpdatePayload, "id">;
    const { email, role, name, phone } = payload;

    if (email) {
      const emailTaken = await qGet<EmailRow>(
        "SELECT email FROM users WHERE email = ? AND id != ?",
        [email, req.params.id],
      );
      if (emailTaken) {
        return next(new AppError("A user with this email already exists", 409));
      }
    }

    const nextEmail = email ?? existingUser.email;
    const nextRole = role ?? existingUser.role;
    const nextName = name ?? existingUser.name;
    const nextPhone = hasOwnField(payload, "phone")
      ? normalizeOptionalText(phone)
      : existingUser.phone;

    await qRun(
      `UPDATE users
       SET email = ?, role = ?, name = ?, phone = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ? AND role IN (${SCHOOL_MANAGED_ROLE_LIST})`,
      [
        nextEmail,
        nextRole,
        nextName,
        nextPhone,
        req.params.id,
        schoolId,
      ],
    );

    await qRun(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        uuidv4(),
        req.user.id,
        "UPDATE",
        "USER",
        req.params.id,
        `Updated user ${req.params.id}`,
        schoolId,
      ],
    );

    const data = await getManagedSchoolUser(req.params.id, schoolId);

    res.json({ status: "success", data });
  }),
);

// ── Reset user password (admin action) ──────────────
router.patch(
  "/:id/reset-password",
  validate(resetUserPasswordSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existingUser = await getManagedSchoolUser(req.params.id, schoolId);
    if (!existingUser) return next(new AppError("User not found", 404));

    const { newPassword } = req.body as { newPassword: string };
    assertPasswordMeetsPolicy(newPassword, schoolId);
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await qRun(
      `UPDATE users
       SET password = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ? AND role IN (${SCHOOL_MANAGED_ROLE_LIST})`,
      [hashedPassword, req.params.id, schoolId],
    );

    await qRun(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        uuidv4(),
        req.user.id,
        "RESET_PASSWORD",
        "USER",
        req.params.id,
        `Admin reset password for user ${req.params.id}`,
        schoolId,
      ],
    );

    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

// ── Delete user ─────────────────────────────────────
router.delete(
  "/:id",
  validate(userIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    if (req.params.id === req.user.id) {
      return next(new AppError("Cannot delete your own account", 400));
    }

    const existing = await getManagedSchoolUser(req.params.id, schoolId);
    if (!existing) return next(new AppError("User not found", 404));

    await qRun(
      `DELETE FROM users
       WHERE id = ? AND school_id = ? AND role IN (${SCHOOL_MANAGED_ROLE_LIST})`,
      [req.params.id, schoolId],
    );

    await qRun(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        uuidv4(),
        req.user.id,
        "DELETE",
        "USER",
        req.params.id,
        `Deleted user ${req.params.id}`,
        schoolId,
      ],
    );

    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
