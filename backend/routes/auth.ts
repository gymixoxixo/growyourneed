import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { type NextFunction, type Request, type Response, Router } from "express";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import type {
  AccountProfileResponse,
  AccountProfileRole,
  AccountProfileStatsResponse,
} from "../../shared/account-profile";
import config from "../config";
import { knex, qGet, qRun } from "../db-query";
import { type AuthRequest, type AuthUser, protect } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { consumeOAuthHandoff, createOAuthHandoff } from "../services/oauth-handoffs";
import { assertPasswordMeetsPolicy } from "../services/security-policy";
import {
  createAuthSession,
  findSessionByRefreshToken,
  revokeAllUserSessions,
  revokeAuthSession,
  revokeSessionByRefreshToken,
  rotateAuthSession,
} from "../services/sessions";
import { passwordResetEmail, sendEmail } from "../utils/email";
import { AppError, catchAsync } from "../utils/error-handler";
import { provisionIndividualWorkspace } from "../utils/individual-workspace";
import passportInstance, { findOrCreateOAuthUser } from "../utils/oauth";
import { buildOwnershipWhere, isIndividualRole } from "../utils/ownership";
import { isDatabaseTimestampFuture, parseDatabaseTimestampMs } from "../utils/timestamps";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  logoutSchema,
  oauthCompleteSchema,
  profileReadSchema,
  profileStatsSchema,
  profileUpdateSchema,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
} from "../validations";

interface UserRow {
  id: string;
  email: string;
  password: string;
  name: string;
  role: string;
  phone: string | null;
  school_id: string | null;
  individual_account_id: string | null;
  created_at: string;
  updated_at: string;
  refresh_token: string | null;
  password_reset_token: string | null;
  password_reset_expires: string | null;
  is_super_admin: number;
}

interface UserProfileRow {
  id: string;
  email: string;
  name: string;
  role: AccountProfileRole;
  phone: string | null;
  avatar_url: string | null;
  school_id: string | null;
  individual_account_id: string | null;
  is_super_admin: number;
  email_verified: number;
  created_at: string;
  updated_at: string;
}

interface CountRow {
  c: number | string;
}

interface CreatedAtRow {
  created_at: string | null;
}

interface IdRow {
  id: string;
}

interface IndividualCompletionProfileRow {
  name: string | null;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  billing_email: string | null;
}

interface RefreshUserRow {
  id: string;
  role: string;
  school_id: string | null;
  individual_account_id: string | null;
  email?: string;
  name?: string;
  is_super_admin?: number;
}

const router = Router();

const getRequestIp = (req: Request) => {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0]?.trim() ?? null;
  }
  return req.ip ?? null;
};

const appendAuthAuditLog = async (input: {
  userId: string;
  schoolId: string | null;
  individualAccountId: string | null;
  action: "LOGIN" | "LOGIN_FAILED" | "LOGOUT";
  details: string;
  ipAddress: string | null;
}) => {
  if (!(input.schoolId || input.individualAccountId)) {
    return;
  }

  await qRun(
    `INSERT INTO audit_logs (
       id,
       user_id,
       action,
       details,
       ip_address,
       school_id,
       individual_account_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      uuidv4(),
      input.userId,
      input.action,
      input.details,
      input.ipAddress,
      input.schoolId,
      input.individualAccountId,
    ],
  );
};

const normalizeTenantScopedUser = <
  T extends {
    role: string;
    school_id: string | null;
    individual_account_id: string | null;
  },
>(
  user: T,
): T =>
  user.role === "individual"
    ? {
        ...user,
        school_id: null,
      }
    : user;

const countValue = (row?: CountRow): number => Number(row?.c || 0);

const getCount = async (sql: string, params: unknown[] = []): Promise<number> =>
  countValue(await qGet<CountRow>(sql, params));

const calculateDaysActive = (createdAt: string | null | undefined): number => {
  const createdAtMs = parseDatabaseTimestampMs(createdAt);
  if (createdAtMs === null) {
    return 0;
  }

  return Math.max(0, Math.floor((Date.now() - createdAtMs) / 86_400_000));
};

const getAccountDaysActive = async (userId: string): Promise<number> => {
  const createdAtRow = await qGet<CreatedAtRow>("SELECT created_at FROM users WHERE id = ?", [
    userId,
  ]);
  return calculateDaysActive(createdAtRow?.created_at);
};

const getIndividualCompletionRate = async (
  userId: string,
  ownershipFilter: ReturnType<typeof buildOwnershipWhere>,
  documentCount: number,
): Promise<number> => {
  const profile = await qGet<IndividualCompletionProfileRow>(
    `SELECT
       u.name,
       u.email,
       u.phone,
       u.avatar_url,
       ia.billing_email
     FROM users u
     LEFT JOIN individual_accounts ia ON ia.id = u.individual_account_id
     WHERE u.id = ?`,
    [userId],
  );
  const [conversationCount, trainingCount] = await Promise.all([
    getCount(
      `SELECT COUNT(*) as c FROM conversations WHERE ${ownershipFilter.clause} AND user_id = ?`,
      [...ownershipFilter.params, userId],
    ),
    getCount(`SELECT COUNT(*) as c FROM training_sources WHERE ${ownershipFilter.clause}`, [
      ...ownershipFilter.params,
    ]),
  ]);

  let score = 0;
  if (profile?.name?.trim()) score += 20;
  if (profile?.email?.trim()) score += 15;
  if (profile?.phone?.trim()) score += 10;
  if (profile?.avatar_url?.trim()) score += 10;
  if (profile?.billing_email?.trim()) score += 10;
  if (documentCount > 0) score += 15;
  if (conversationCount > 0) score += 10;
  if (trainingCount > 0) score += 10;

  return Math.min(100, score);
};

const getSchoolAssignmentCompletionRate = async (schoolId: string | null): Promise<number> => {
  const [closedAssignments, totalAssignments] = await Promise.all([
    getCount("SELECT COUNT(*) as c FROM assignments WHERE school_id = ? AND status = 'closed'", [
      schoolId,
    ]),
    getCount("SELECT COUNT(*) as c FROM assignments WHERE school_id = ?", [schoolId]),
  ]);

  return totalAssignments > 0 ? Math.round((closedAssignments / totalAssignments) * 100) : 0;
};

const getProfileCompletionRate = (
  user: AuthUser,
  ownershipFilter: ReturnType<typeof buildOwnershipWhere>,
  documentCount: number,
): Promise<number> =>
  isIndividualRole(user.role)
    ? getIndividualCompletionRate(user.id, ownershipFilter, documentCount)
    : getSchoolAssignmentCompletionRate(user.school_id);

const buildAuthToken = (
  user: Pick<UserRow, "id" | "role" | "school_id" | "individual_account_id">,
  sessionId?: string,
) => {
  const normalizedUser = normalizeTenantScopedUser(user);

  return jwt.sign(
    {
      id: normalizedUser.id,
      role: normalizedUser.role,
      school_id: normalizedUser.school_id,
      individual_account_id: normalizedUser.individual_account_id,
      ...(sessionId ? { sid: sessionId } : {}),
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn } as jwt.SignOptions,
  );
};

/**
 * @openapi
 * /auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Authenticate with email and password
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: user@example.com
 *               password:
 *                 type: string
 *                 example: your-password
 *     responses:
 *       200:
 *         description: Successful login — returns JWT + refresh token
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 token:
 *                   type: string
 *                   description: Short-lived JWT (7d default)
 *                 refreshToken:
 *                   type: string
 *                   description: Opaque refresh token
 *                 user:
 *                   $ref: '#/components/schemas/User'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       401:
 *         description: Invalid email or password
 */
router.post(
  "/login",
  validate(loginSchema),
  catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const { email, password } = req.body;

    const user = await qGet<UserRow>(
      "SELECT id, email, password, name, role, phone, school_id, individual_account_id, refresh_token, COALESCE(is_super_admin, 0) AS is_super_admin FROM users WHERE email = ?",
      [email],
    );
    if (!(user && (await bcrypt.compare(password, user.password)))) {
      if (user) {
        const normalizedUser = normalizeTenantScopedUser(user);
        await appendAuthAuditLog({
          userId: normalizedUser.id,
          schoolId: normalizedUser.school_id,
          individualAccountId: normalizedUser.individual_account_id,
          action: "LOGIN_FAILED",
          details: `Failed login attempt for ${normalizedUser.email}`,
          ipAddress: getRequestIp(req),
        });
      }
      return next(new AppError("Incorrect email or password", 401));
    }

    const refreshToken = crypto.randomBytes(40).toString("hex");
    const normalizedUser = normalizeTenantScopedUser(user);
    const { sessionId } = await createAuthSession({
      userId: normalizedUser.id,
      schoolId: normalizedUser.school_id,
      individualAccountId: normalizedUser.individual_account_id,
      refreshToken,
      ipAddress: getRequestIp(req),
      userAgent: req.headers["user-agent"] ?? null,
    });
    const token = buildAuthToken(normalizedUser, sessionId);
    await appendAuthAuditLog({
      userId: normalizedUser.id,
      schoolId: normalizedUser.school_id,
      individualAccountId: normalizedUser.individual_account_id,
      action: "LOGIN",
      details: `Successful login for ${normalizedUser.email}`,
      ipAddress: getRequestIp(req),
    });

    res.json({
      status: "success",
      token,
      refreshToken,
      user: {
        id: normalizedUser.id,
        email: normalizedUser.email,
        name: normalizedUser.name,
        role: normalizedUser.role,
        school_id: normalizedUser.school_id,
        individual_account_id: normalizedUser.individual_account_id,
        is_super_admin: normalizedUser.is_super_admin,
      },
    });
  }),
);

router.post(
  "/register",
  validate(registerSchema),
  catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const { name, email, password } = req.body as {
      name: string;
      email: string;
      password: string;
    };

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await qGet<IdRow>("SELECT id FROM users WHERE email = ?", [normalizedEmail]);
    if (existing) {
      return next(new AppError("A user with this email already exists", 409));
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await provisionIndividualWorkspace({
      email: normalizedEmail,
      name,
      password: hashedPassword,
      source: "register",
    });

    res.status(201).json({
      status: "success",
      data: {
        user_id: user.id,
        school_id: user.school_id,
        individual_account_id: user.individual_account_id,
        role: user.role,
      },
    });
  }),
);

/**
 * @openapi
 * /auth/me:
 *   get:
 *     tags: [Auth]
 *     summary: Get current authenticated user
 *     responses:
 *       200:
 *         description: Current user profile
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   $ref: '#/components/schemas/User'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *   patch:
 *     tags: [Auth]
 *     summary: Update current user profile (name, email, phone, avatar)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *               phone:
 *                 type: string
 *               avatar_url:
 *                 type: string
 *     responses:
 *       200:
 *         description: Updated user profile
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   $ref: '#/components/schemas/User'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
router.get(
  "/me",
  protect,
  validate(profileReadSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const user = await qGet<UserProfileRow>(
      `SELECT
         id,
         email,
         COALESCE(name, email) AS name,
         role,
         phone,
         avatar_url,
         school_id,
         individual_account_id,
         COALESCE(is_super_admin, 0) AS is_super_admin,
         COALESCE(email_verified, 0) AS email_verified,
         created_at,
         updated_at
       FROM users
       WHERE id = ?`,
      [req.user.id],
    );
    if (!user) return res.status(404).json({ status: "error", message: "User not found" });
    const response: AccountProfileResponse = {
      status: "success",
      data: normalizeTenantScopedUser(user),
    };
    res.json(response);
  }),
);

router.patch(
  "/me",
  protect,
  validate(profileUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const { name, email, phone, avatar_url } = req.body as {
      name?: string;
      email?: string;
      phone?: string | null;
      avatar_url?: string | null;
    };
    const existing = await qGet<IdRow>("SELECT id FROM users WHERE id = ?", [req.user.id]);
    if (!existing) return next(new AppError("User not found", 404));

    const normalizedEmail = email?.trim().toLowerCase();
    if (normalizedEmail) {
      const conflict = await qGet<IdRow>("SELECT id FROM users WHERE email = ? AND id != ?", [
        normalizedEmail,
        req.user.id,
      ]);
      if (conflict) {
        return next(new AppError("Email already in use", 409));
      }
    }

    const fields: string[] = [];
    const params: Array<string | null> = [];

    if (name !== undefined) {
      fields.push("name = ?");
      params.push(name.trim());
    }
    if (email !== undefined) {
      fields.push("email = ?");
      params.push(normalizedEmail ?? email);
    }
    if (phone !== undefined) {
      fields.push("phone = ?");
      params.push(phone?.trim() ? phone.trim() : null);
    }
    if (avatar_url !== undefined) {
      fields.push("avatar_url = ?");
      params.push(avatar_url?.trim() ? avatar_url.trim() : null);
    }

    if (fields.length > 0) {
      const accountFields: string[] = [];
      const accountParams: Array<string | null> = [];
      const customerFields: string[] = [];
      const customerParams: Array<string | null> = [];

      if (isIndividualRole(req.user.role) && req.user.individual_account_id) {
        if (name !== undefined) {
          accountFields.push("display_name = ?");
          accountParams.push(name.trim());
          customerFields.push("name = ?");
          customerParams.push(name.trim());
        }

        if (email !== undefined) {
          accountFields.push("billing_email = ?");
          accountParams.push(normalizedEmail ?? email);
          customerFields.push("email = ?");
          customerParams.push(normalizedEmail ?? email);
        }
      }

      fields.push("updated_at = CURRENT_TIMESTAMP");
      if (accountFields.length > 0) {
        accountFields.push("updated_at = CURRENT_TIMESTAMP");
      }
      if (customerFields.length > 0) {
        customerFields.push("updated_at = CURRENT_TIMESTAMP");
      }

      await knex.transaction(async (trx) => {
        await trx.raw(`UPDATE users SET ${fields.join(", ")} WHERE id = ?`, [
          ...params,
          req.user.id,
        ]);

        if (accountFields.length > 0 && req.user.individual_account_id) {
          await trx.raw(
            `UPDATE individual_accounts
             SET ${accountFields.join(", ")}
             WHERE id = ? AND user_id = ?`,
            [...accountParams, req.user.individual_account_id, req.user.id],
          );
        }

        if (customerFields.length > 0 && req.user.individual_account_id) {
          await trx.raw(
            `UPDATE billing_customers
             SET ${customerFields.join(", ")}
             WHERE individual_account_id = ?`,
            [...customerParams, req.user.individual_account_id],
          );
        }
      });
    }

    const user = await qGet<UserProfileRow>(
      `SELECT
         id,
         email,
         COALESCE(name, email) AS name,
         role,
         phone,
         avatar_url,
         school_id,
         individual_account_id,
         COALESCE(is_super_admin, 0) AS is_super_admin,
         COALESCE(email_verified, 0) AS email_verified,
         created_at,
         updated_at
       FROM users
       WHERE id = ?`,
      [req.user.id],
    );
    if (!user) {
      return next(new AppError("User not found", 404));
    }
    const response: AccountProfileResponse = {
      status: "success",
      data: normalizeTenantScopedUser(user),
    };
    res.json(response);
  }),
);

router.get(
  "/me/stats",
  protect,
  validate(profileStatsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const uid = req.user.id;
    const ownershipFilter = buildOwnershipWhere(req.user);
    const [loginCount, docCount] = await Promise.all([
      getCount(
        `SELECT COUNT(*) as c
         FROM audit_logs
         WHERE user_id = ?
           AND ${ownershipFilter.clause}
           AND action LIKE ?`,
        [uid, ...ownershipFilter.params, "%login%"],
      ),
      getCount(
        `SELECT COUNT(*) as c FROM documents WHERE ${ownershipFilter.clause}`,
        ownershipFilter.params,
      ),
    ]);
    const [completionRate, daysSinceCreation] = await Promise.all([
      getProfileCompletionRate(req.user, ownershipFilter, docCount),
      getAccountDaysActive(uid),
    ]);
    const response: AccountProfileStatsResponse = {
      status: "success",
      data: {
        sessions: loginCount,
        completion_rate: completionRate,
        documents: docCount,
        days_active: daysSinceCreation,
      },
    };
    res.json(response);
  }),
);

/**
 * @openapi
 * /auth/change-password:
 *   post:
 *     tags: [Auth]
 *     summary: Change password for the authenticated user
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [currentPassword, newPassword]
 *             properties:
 *               currentPassword:
 *                 type: string
 *               newPassword:
 *                 type: string
 *                 minLength: 8
 *     responses:
 *       200:
 *         description: Password changed successfully
 *       401:
 *         description: Current password is incorrect
 */
router.post(
  "/change-password",
  protect,
  validate(changePasswordSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const { currentPassword, newPassword } = req.body as {
      currentPassword: string;
      newPassword: string;
    };
    const user = await qGet<Pick<UserRow, "id" | "password" | "school_id">>(
      "SELECT id, password, school_id FROM users WHERE id = ?",
      [req.user.id],
    );
    if (!(user && (await bcrypt.compare(currentPassword, user.password)))) {
      return next(new AppError("Current password is incorrect", 401));
    }
    await assertPasswordMeetsPolicy(newPassword, user.school_id);
    const hash = await bcrypt.hash(newPassword, 10);
    await qRun("UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [
      hash,
      req.user.id,
    ]);
    await revokeAllUserSessions(
      req.user.id,
      req.sessionId ? { exceptSessionId: req.sessionId } : undefined,
    );
    res.json({ status: "success", message: "Password changed successfully" });
  }),
);

/**
 * @openapi
 * /auth/forgot-password:
 *   post:
 *     tags: [Auth]
 *     summary: Request a password reset email
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *     responses:
 *       200:
 *         description: Reset email sent (always 200 to prevent user enumeration)
 */
// ── Forgot Password ─────────────────────────────────
router.post(
  "/forgot-password",
  validate(forgotPasswordSchema),
  catchAsync(async (req: Request, res: Response) => {
    const { email } = req.body;
    const user = await qGet<IdRow>("SELECT id FROM users WHERE email = ?", [email]);

    // Always return success to prevent email enumeration
    if (!user) {
      return res.json({
        status: "success",
        message: "If that email exists, a reset link has been sent.",
      });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto.createHash("sha256").update(resetToken).digest("hex");
    const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour

    await qRun(
      "UPDATE users SET password_reset_token = ?, password_reset_expires = ? WHERE id = ?",
      [hashedToken, expires, user.id],
    );

    const resetUrl = `${config.frontendUrl}/reset-password?token=${resetToken}`;
    await sendEmail({
      to: email,
      subject: "Password Reset Request",
      html: passwordResetEmail(resetUrl),
    });

    res.json({
      status: "success",
      message: "If that email exists, a reset link has been sent.",
    });
  }),
);

// ── Reset Password ──────────────────────────────────
router.post(
  "/reset-password",
  validate(resetPasswordSchema),
  catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const { token, newPassword } = req.body;
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    const user = await qGet<Pick<UserRow, "id" | "school_id" | "password_reset_expires">>(
      `SELECT id, school_id, password_reset_expires
       FROM users
       WHERE password_reset_token = ?`,
      [hashedToken],
    );

    if (!(user && isDatabaseTimestampFuture(user.password_reset_expires))) {
      return next(new AppError("Invalid or expired reset token", 400));
    }

    await assertPasswordMeetsPolicy(newPassword, user.school_id);
    const hash = await bcrypt.hash(newPassword, 12);
    await qRun(
      "UPDATE users SET password = ?, password_reset_token = NULL, password_reset_expires = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [hash, user.id],
    );

    res.json({
      status: "success",
      message: "Password has been reset successfully.",
    });
  }),
);

// ── Refresh Token ───────────────────────────────────
router.post(
  "/logout",
  validate(logoutSchema),
  catchAsync(async (req: Request, res: Response) => {
    let logoutContext: Pick<
      UserRow,
      "id" | "email" | "school_id" | "individual_account_id"
    > | null = null;

    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith("Bearer ")) {
      const token = authHeader.split(" ")[1];
      try {
        const decoded = jwt.verify(token, config.jwtSecret) as {
          id?: string;
          sid?: string;
        };
        if (decoded.sid) {
          await revokeAuthSession(decoded.sid);
        }
        if (decoded.id) {
          logoutContext =
            (await qGet<Pick<UserRow, "id" | "email" | "school_id" | "individual_account_id">>(
              `SELECT id, email, school_id, individual_account_id
               FROM users
               WHERE id = ?`,
              [decoded.id],
            )) ?? null;
        }
      } catch {
        logoutContext = null;
      }
    }

    if (req.body.refreshToken) {
      const revokedSession = await revokeSessionByRefreshToken(req.body.refreshToken);
      if (revokedSession && !logoutContext) {
        logoutContext =
          (await qGet<Pick<UserRow, "id" | "email" | "school_id" | "individual_account_id">>(
            `SELECT id, email, school_id, individual_account_id
             FROM users
             WHERE id = ?`,
            [revokedSession.user_id],
          )) ?? null;
      }
    }

    if (logoutContext) {
      await appendAuthAuditLog({
        userId: logoutContext.id,
        schoolId: logoutContext.school_id,
        individualAccountId: logoutContext.individual_account_id,
        action: "LOGOUT",
        details: `Logout requested for ${logoutContext.email}`,
        ipAddress: getRequestIp(req),
      });
    }

    res.json({ status: "success" });
  }),
);

router.post(
  "/refresh-token",
  validate(refreshTokenSchema),
  catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const { refreshToken } = req.body;
    const session = await findSessionByRefreshToken(refreshToken);
    if (!session) {
      return next(new AppError("Invalid refresh token", 401));
    }

    const user = await qGet<RefreshUserRow>(
      "SELECT id, role, school_id, individual_account_id FROM users WHERE id = ?",
      [session.user_id],
    );
    if (!user) {
      return next(new AppError("Invalid refresh token", 401));
    }

    const newRefreshToken = crypto.randomBytes(40).toString("hex");
    await rotateAuthSession(session.id, newRefreshToken);
    const token = buildAuthToken(user, session.id);

    res.json({ status: "success", token, refreshToken: newRefreshToken });
  }),
);

// ── OAuth2 / SSO ────────────────────────────────────

interface OAuthSessionData {
  oauthState?: string;
}

/** Issue a JWT + refresh token for an OAuth-authenticated user and redirect to frontend */
async function issueOAuthHandoff(
  res: Response,
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
    school_id: string | null;
    individual_account_id: string | null;
  },
): Promise<void> {
  const { code } = await createOAuthHandoff(user.id);
  const params = new URLSearchParams({ code });
  res.redirect(`${config.frontendUrl}/auth/callback?${params.toString()}`);
}

// ── Google OAuth ────────────────────────────────────

/**
 * @openapi
 * /auth/google:
 *   get:
 *     tags: [Auth]
 *     summary: Initiate Google OAuth2 login
 *     security: []
 *     responses:
 *       302:
 *         description: Redirects to Google consent screen
 */
router.get("/google", passportInstance.authenticate("google", { scope: ["profile", "email"] }));

/**
 * @openapi
 * /auth/google/callback:
 *   get:
 *     tags: [Auth]
 *     summary: Google OAuth2 callback — issues JWT and redirects to frontend
 *     security: []
 *     responses:
 *       302:
 *         description: Redirects to /auth/callback with token params
 */
router.get(
  "/google/callback",
  passportInstance.authenticate("google", {
    session: false,
    failureRedirect: `${config.frontendUrl}/login?error=google_failed`,
  }),
  async (req: Request, res: Response) => {
    const user = req.user as {
      id: string;
      email: string;
      name: string;
      role: string;
      school_id: string | null;
      individual_account_id: string | null;
    };
    try {
      await issueOAuthHandoff(res, user);
    } catch {
      res.redirect(`${config.frontendUrl}/login?error=session_error`);
    }
  },
);

// ── Microsoft OAuth ─────────────────────────────────

/**
 * @openapi
 * /auth/microsoft:
 *   get:
 *     tags: [Auth]
 *     summary: Initiate Microsoft OAuth2 login
 *     security: []
 *     responses:
 *       302:
 *         description: Redirects to Microsoft consent screen
 */
router.get("/microsoft", (req: Request, res: Response) => {
  if (!config.microsoftClientId) {
    return res.redirect(`${config.frontendUrl}/login?error=microsoft_not_configured`);
  }
  const state = crypto.randomBytes(16).toString("hex");
  (req.session as OAuthSessionData).oauthState = state;

  const params = new URLSearchParams({
    client_id: config.microsoftClientId,
    response_type: "code",
    redirect_uri: `${config.oauthRedirectBase}/api/auth/microsoft/callback`,
    scope: "openid email profile User.Read",
    state,
    response_mode: "query",
  });
  res.redirect(
    `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${params.toString()}`,
  );
});

interface MicrosoftTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface MicrosoftGraphUser {
  mail?: string;
  userPrincipalName?: string;
  displayName?: string;
}

/**
 * @openapi
 * /auth/microsoft/callback:
 *   get:
 *     tags: [Auth]
 *     summary: Microsoft OAuth2 callback — issues JWT and redirects to frontend
 *     security: []
 *     responses:
 *       302:
 *         description: Redirects to /auth/callback with token params
 */
router.get(
  "/microsoft/callback",
  catchAsync(async (req: Request, res: Response) => {
    const { code, state, error } = req.query;

    if (error) {
      return res.redirect(`${config.frontendUrl}/login?error=microsoft_denied`);
    }

    const sessionState = (req.session as OAuthSessionData).oauthState;
    if (!(state && sessionState) || state !== sessionState) {
      return res.redirect(`${config.frontendUrl}/login?error=invalid_state`);
    }
    // Clear state from session
    delete (req.session as OAuthSessionData).oauthState;

    if (!(config.microsoftClientId && config.microsoftClientSecret)) {
      return res.redirect(`${config.frontendUrl}/login?error=microsoft_not_configured`);
    }

    // Exchange authorization code for tokens
    const tokenRes = await fetch("https://login.microsoftonline.com/common/oauth2/v2.0/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: config.microsoftClientId,
        client_secret: config.microsoftClientSecret,
        code: String(code),
        redirect_uri: `${config.oauthRedirectBase}/api/auth/microsoft/callback`,
        grant_type: "authorization_code",
      }),
    });
    const tokenData = (await tokenRes.json()) as MicrosoftTokenResponse;

    if (!tokenData.access_token) {
      return res.redirect(`${config.frontendUrl}/login?error=microsoft_token_failed`);
    }

    // Fetch user profile from Microsoft Graph
    const graphRes = await fetch("https://graph.microsoft.com/v1.0/me", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const graphUser = (await graphRes.json()) as MicrosoftGraphUser;

    const email = graphUser.mail ?? graphUser.userPrincipalName;
    if (!email) {
      return res.redirect(`${config.frontendUrl}/login?error=no_email`);
    }

    const user = await findOrCreateOAuthUser(email, graphUser.displayName ?? email);
    await issueOAuthHandoff(res, user);
  }),
);

router.post(
  "/oauth/complete",
  validate(oauthCompleteSchema),
  catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const handoff = await consumeOAuthHandoff(req.body.code);
    if (!handoff) {
      return next(new AppError("Invalid or expired OAuth handoff code.", 400));
    }

    const user = await qGet<
      Pick<
        UserRow,
        "id" | "email" | "name" | "role" | "school_id" | "individual_account_id" | "is_super_admin"
      >
    >(
      `SELECT
         id,
         email,
         name,
         role,
         school_id,
         individual_account_id,
         COALESCE(is_super_admin, 0) AS is_super_admin
       FROM users
       WHERE id = ?`,
      [handoff.userId],
    );

    if (!user) {
      return next(new AppError("OAuth user no longer exists.", 404));
    }

    const refreshToken = crypto.randomBytes(40).toString("hex");
    const normalizedUser = normalizeTenantScopedUser(user);
    const { sessionId } = await createAuthSession({
      userId: normalizedUser.id,
      schoolId: normalizedUser.school_id,
      individualAccountId: normalizedUser.individual_account_id,
      refreshToken,
      ipAddress: getRequestIp(req),
      userAgent: req.headers["user-agent"] ?? null,
    });
    const token = buildAuthToken(normalizedUser, sessionId);
    await appendAuthAuditLog({
      userId: normalizedUser.id,
      schoolId: normalizedUser.school_id,
      individualAccountId: normalizedUser.individual_account_id,
      action: "LOGIN",
      details: `Successful OAuth login for ${normalizedUser.email}`,
      ipAddress: getRequestIp(req),
    });

    res.json({
      status: "success",
      token,
      refreshToken,
      user: {
        id: normalizedUser.id,
        email: normalizedUser.email,
        name: normalizedUser.name,
        role: normalizedUser.role,
        school_id: normalizedUser.school_id,
        individual_account_id: normalizedUser.individual_account_id,
        is_super_admin: normalizedUser.is_super_admin,
      },
    });
  }),
);

export default router;
