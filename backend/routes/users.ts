import bcrypt from "bcryptjs";
import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { assertPasswordMeetsPolicy } from "../services/security-policy";
import { validate } from "../middleware/validate";
import type { CountRow, EmailRow, IdRow, UserRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  resetUserPasswordSchema,
  updateUserSchema,
  userListQuerySchema,
  userSchema,
} from "../validations";

const USER_COLUMNS =
  "id, email, role, name, phone, school_id, email_verified, created_at, updated_at";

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

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

// ── List users (paginated, filterable, sortable) ────
router.get(
  "/",
  validate(userListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const role = req.query.role as string | undefined;
    const search = req.query.search as string | undefined;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 25;
    const sortBy = resolveUserSortColumn(req.query.sortBy);
    const sortDir = req.query.sortDir === "asc" ? "ASC" : "DESC";
    const offset = (page - 1) * limit;

    let whereClause = "WHERE school_id = ?";
    const params: (string | number)[] = [req.user.school_id];

    if (role) {
      whereClause += " AND role = ?";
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

    const data = await qAll<UserRow>(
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
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = await qGet<UserRow>(
      `SELECT ${USER_COLUMNS} FROM users WHERE id = ? AND school_id = ?`,
      [req.params.id, req.user.school_id],
    );
    if (!data) return next(new AppError("User not found", 404));
    res.json({ status: "success", data });
  }),
);

// ── Create user ─────────────────────────────────────
router.post(
  "/",
  validate(userSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const { email, password, role, name, phone } = req.body as {
      email: string;
      password: string;
      role: string;
      name: string;
      phone?: string;
    };

    const existing = await qGet<EmailRow>(
      "SELECT email FROM users WHERE email = ?",
      [email],
    );
    if (existing) {
      return next(new AppError("A user with this email already exists", 409));
    }

    assertPasswordMeetsPolicy(password, req.user.school_id);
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
        phone || null,
        req.user.school_id,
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
        req.user.school_id,
      ],
    );

    const user = await qGet<UserRow>(
      `SELECT ${USER_COLUMNS} FROM users WHERE id = ? AND school_id = ?`,
      [id, req.user.school_id],
    );

    res.status(201).json({ status: "success", data: user });
  }),
);

// ── Update user ─────────────────────────────────────
router.put(
  "/:id",
  validate(updateUserSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existingUser = await qGet<IdRow>(
      "SELECT id FROM users WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    if (!existingUser) return next(new AppError("User not found", 404));

    const { email, role, name, phone } = req.body as {
      email?: string;
      role?: string;
      name?: string;
      phone?: string;
    };

    if (email) {
      const emailTaken = await qGet<EmailRow>(
        "SELECT email FROM users WHERE email = ? AND id != ?",
        [email, req.params.id],
      );
      if (emailTaken) {
        return next(new AppError("A user with this email already exists", 409));
      }
    }

    await qRun(
      "UPDATE users SET email = COALESCE(?, email), role = COALESCE(?, role), name = COALESCE(?, name), phone = COALESCE(?, phone), updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [
        email ?? null,
        role ?? null,
        name ?? null,
        phone ?? null,
        req.params.id,
        req.user.school_id,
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
        req.user.school_id,
      ],
    );

    const data = await qGet<UserRow>(
      `SELECT ${USER_COLUMNS} FROM users WHERE id = ? AND school_id = ?`,
      [req.params.id, req.user.school_id],
    );

    res.json({ status: "success", data });
  }),
);

// ── Reset user password (admin action) ──────────────
router.patch(
  "/:id/reset-password",
  validate(resetUserPasswordSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existingUser = await qGet<IdRow>(
      "SELECT id FROM users WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    if (!existingUser) return next(new AppError("User not found", 404));

    const { newPassword } = req.body as { newPassword: string };
    assertPasswordMeetsPolicy(newPassword, req.user.school_id);
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await qRun(
      "UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [hashedPassword, req.params.id, req.user.school_id],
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
        req.user.school_id,
      ],
    );

    res.json({ status: "success", message: "Password reset successfully" });
  }),
);

// ── Delete user ─────────────────────────────────────
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    if (req.params.id === req.user.id) {
      return next(new AppError("Cannot delete your own account", 400));
    }

    const existing = await qGet<IdRow>(
      "SELECT id FROM users WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    if (!existing) return next(new AppError("User not found", 404));

    await qRun("DELETE FROM users WHERE id = ? AND school_id = ?", [
      req.params.id,
      req.user.school_id,
    ]);

    await qRun(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        uuidv4(),
        req.user.id,
        "DELETE",
        "USER",
        req.params.id,
        `Deleted user ${req.params.id}`,
        req.user.school_id,
      ],
    );

    res.json({ status: "success", message: "User deleted" });
  }),
);

export default router;
