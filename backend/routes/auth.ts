import bcrypt from "bcryptjs";
import crypto from "crypto";
import { NextFunction, Request, Response, Router } from "express";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import config from "../config";
import db from "../db";
import { qGet, qRun } from "../db-query";
import { AuthRequest, protect } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { passwordResetEmail, sendEmail } from "../utils/email";
import { AppError, catchAsync } from "../utils/error-handler";
import { provisionIndividualWorkspace } from "../utils/individual-workspace";
import { buildOwnershipWhere, isIndividualRole } from "../utils/ownership";
import passportInstance, { findOrCreateOAuthUser } from "../utils/oauth";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  profileUpdateSchema,
  registerSchema,
  refreshTokenSchema,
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
  role: string;
  phone: string | null;
  avatar_url: string | null;
  school_id: string | null;
  individual_account_id: string | null;
  is_super_admin: number;
  created_at?: string;
}

interface CountRow {
  c: number;
}

interface DaysRow {
  days: number;
}

interface IdRow {
  id: string;
}

interface RefreshUserRow {
  id: string;
  role: string;
  school_id: string | null;
  individual_account_id: string | null;
}

const router = Router();

// Seed all demo accounts synchronously at startup so they exist before any login attempt
const seedDemoAccounts = () => {
  const accounts: Array<{
    email: string;
    password: string;
    role: string;
    name: string;
  }> = [
    {
      email: "admin@school.edu",
      password: "admin123",
      role: "admin",
      name: "Super Admin",
    },
    {
      email: "teacher@school.edu",
      password: "teacher123",
      role: "teacher",
      name: "Demo Teacher",
    },
    {
      email: "student@school.edu",
      password: "student123",
      role: "student",
      name: "Demo Student",
    },
    {
      email: "parent@school.edu",
      password: "parent123",
      role: "parent",
      name: "Demo Parent",
    },
  ];

  for (const acc of accounts) {
    const existing = db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get(acc.email);
    if (!existing) {
      const hash = bcrypt.hashSync(acc.password, 10);
      db.prepare(
        "INSERT INTO users (id, email, password, role, name, school_id) VALUES (?, ?, ?, ?, ?, ?)",
      ).run(uuidv4(), acc.email, hash, acc.role, acc.name, "school_1");
    }
  }

  // Ensure a corresponding students record exists for the student demo account
  const studentRecord = db
    .prepare("SELECT id FROM students WHERE email = ? AND school_id = ?")
    .get("student@school.edu", "school_1");
  if (!studentRecord) {
    db.prepare(
      "INSERT INTO students (id, name, email, grade, status, school_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      uuidv4(),
      "Demo Student",
      "student@school.edu",
      "10",
      "active",
      "school_1",
    );
  }
};

// Only seed demo accounts in development or when explicitly opted in via SEED_DEMO_ACCOUNTS=true
if (config.seedDemoAccounts) {
  seedDemoAccounts();
}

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
 *                 example: admin@school.edu
 *               password:
 *                 type: string
 *                 example: admin123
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
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return next(new AppError("Incorrect email or password", 401));
    }

    const token = jwt.sign(
      {
        id: user.id,
        role: user.role,
        school_id: user.school_id,
        individual_account_id: user.individual_account_id,
      },
      config.jwtSecret,
      { expiresIn: config.jwtExpiresIn } as jwt.SignOptions,
    );

    const refreshToken = crypto.randomBytes(40).toString("hex");
    const hashedRefreshToken = crypto
      .createHash("sha256")
      .update(refreshToken)
      .digest("hex");
    await qRun("UPDATE users SET refresh_token = ? WHERE id = ?", [
      hashedRefreshToken,
      user.id,
    ]);

    res.json({
      status: "success",
      token,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        school_id: user.school_id,
        individual_account_id: user.individual_account_id,
        is_super_admin: user.is_super_admin,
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
    const existing = await qGet<IdRow>("SELECT id FROM users WHERE email = ?", [
      normalizedEmail,
    ]);
    if (existing) {
      return next(new AppError("A user with this email already exists", 409));
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = provisionIndividualWorkspace({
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
  catchAsync(async (req: AuthRequest, res: Response) => {
    const user = await qGet<UserProfileRow>(
      "SELECT id, email, name, role, phone, avatar_url, school_id, individual_account_id, COALESCE(is_super_admin, 0) AS is_super_admin, created_at FROM users WHERE id = ?",
      [req.user.id],
    );
    if (!user)
      return res
        .status(404)
        .json({ status: "error", message: "User not found" });
    res.json({ status: "success", data: user });
  }),
);

router.patch(
  "/me",
  protect,
  validate(profileUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { name, email, phone, avatar_url } = req.body;
    await qRun(
      "UPDATE users SET name = COALESCE(?, name), email = COALESCE(?, email), phone = COALESCE(?, phone), avatar_url = COALESCE(?, avatar_url), updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [name, email, phone, avatar_url, req.user.id],
    );
    const user = await qGet<UserProfileRow>(
      "SELECT id, email, name, role, phone, avatar_url, school_id, individual_account_id, COALESCE(is_super_admin, 0) AS is_super_admin FROM users WHERE id = ?",
      [req.user.id],
    );
    res.json({ status: "success", data: user });
  }),
);

router.get(
  "/me/stats",
  protect,
  catchAsync(async (req: AuthRequest, res: Response) => {
    const uid = req.user.id;
    const ownershipFilter = buildOwnershipWhere(req.user);
    const loginRow = await qGet<CountRow>(
      `SELECT COUNT(*) as c
       FROM audit_logs
       WHERE user_id = ?
         AND ${ownershipFilter.clause}
         AND action LIKE ?`,
      [uid, ...ownershipFilter.params, "%login%"],
    );
    const loginCount = loginRow?.c || 0;
    const docRow = await qGet<CountRow>(
      `SELECT COUNT(*) as c FROM documents WHERE ${ownershipFilter.clause}`,
      ownershipFilter.params,
    );
    const docCount = docRow?.c || 0;
    const completionRate = isIndividualRole(req.user.role)
      ? Math.min(100, Math.round((docCount / Math.max(docCount, 1)) * 100))
      : (() => {
          const doneRow = db
            .prepare(
              "SELECT COUNT(*) as c FROM assignments WHERE school_id = ? AND status = 'closed'",
            )
            .get(req.user.school_id) as CountRow | undefined;
          const totalRow = db
            .prepare("SELECT COUNT(*) as c FROM assignments WHERE school_id = ?")
            .get(req.user.school_id) as CountRow | undefined;
          return Math.round(
            (Number(doneRow?.c || 0) / Number(totalRow?.c || 1)) * 100,
          );
        })();
    const daysRow = await qGet<DaysRow>(
      "SELECT CAST((julianday('now') - julianday(created_at)) AS INTEGER) as days FROM users WHERE id = ?",
      [uid],
    );
    const daysSinceCreation = daysRow?.days || 0;
    res.json({
      status: "success",
      data: {
        sessions: loginCount,
        completion_rate: completionRate,
        documents: docCount,
        days_active: daysSinceCreation,
      },
    });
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
    const { currentPassword, newPassword } = req.body;
    const user = await qGet<Pick<UserRow, "id" | "password">>(
      "SELECT id, password FROM users WHERE id = ?",
      [req.user.id],
    );
    if (!user || !(await bcrypt.compare(currentPassword, user.password))) {
      return next(new AppError("Current password is incorrect", 401));
    }
    const hash = await bcrypt.hash(newPassword, 10);
    await qRun(
      "UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [hash, req.user.id],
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
    const user = await qGet<IdRow>("SELECT id FROM users WHERE email = ?", [
      email,
    ]);

    // Always return success to prevent email enumeration
    if (!user) {
      return res.json({
        status: "success",
        message: "If that email exists, a reset link has been sent.",
      });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");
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

    const user = await qGet<IdRow>(
      "SELECT id FROM users WHERE password_reset_token = ? AND password_reset_expires > datetime('now')",
      [hashedToken],
    );

    if (!user) {
      return next(new AppError("Invalid or expired reset token", 400));
    }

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
  "/refresh-token",
  validate(refreshTokenSchema),
  catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const { refreshToken } = req.body;

    const hashedToken = crypto
      .createHash("sha256")
      .update(refreshToken)
      .digest("hex");
    const user = await qGet<RefreshUserRow>(
      "SELECT id, role, school_id, individual_account_id FROM users WHERE refresh_token = ?",
      [hashedToken],
    );
    if (!user) {
      return next(new AppError("Invalid refresh token", 401));
    }

    const token = jwt.sign(
      {
        id: user.id,
        role: user.role,
        school_id: user.school_id,
        individual_account_id: user.individual_account_id,
      },
      config.jwtSecret,
      { expiresIn: config.jwtExpiresIn } as jwt.SignOptions,
    );

    const newRefreshToken = crypto.randomBytes(40).toString("hex");
    const hashedNewRefreshToken = crypto
      .createHash("sha256")
      .update(newRefreshToken)
      .digest("hex");
    await qRun("UPDATE users SET refresh_token = ? WHERE id = ?", [
      hashedNewRefreshToken,
      user.id,
    ]);

    res.json({ status: "success", token, refreshToken: newRefreshToken });
  }),
);

// ── OAuth2 / SSO ────────────────────────────────────

interface OAuthSessionData {
  oauthState?: string;
}

/** Issue a JWT + refresh token for an OAuth-authenticated user and redirect to frontend */
async function issueOAuthSession(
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
  const token = jwt.sign(
    {
      id: user.id,
      role: user.role,
      school_id: user.school_id,
      individual_account_id: user.individual_account_id,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn } as jwt.SignOptions,
  );
  const refreshToken = crypto.randomBytes(40).toString("hex");
  const hashed = crypto.createHash("sha256").update(refreshToken).digest("hex");
  await qRun("UPDATE users SET refresh_token = ? WHERE id = ?", [
    hashed,
    user.id,
  ]);

  const params = new URLSearchParams({
    token,
    refreshToken,
    user: JSON.stringify({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      school_id: user.school_id,
      individual_account_id: user.individual_account_id,
    }),
  });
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
router.get(
  "/google",
  passportInstance.authenticate("google", { scope: ["profile", "email"] }),
);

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
  (req: Request, res: Response) => {
    const user = req.user as {
      id: string;
      email: string;
      name: string;
      role: string;
      school_id: string | null;
      individual_account_id: string | null;
    };
    void issueOAuthSession(res, user).catch(() => {
      res.redirect(`${config.frontendUrl}/login?error=session_error`);
    });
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
    return res.redirect(
      `${config.frontendUrl}/login?error=microsoft_not_configured`,
    );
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
    if (!state || !sessionState || state !== sessionState) {
      return res.redirect(`${config.frontendUrl}/login?error=invalid_state`);
    }
    // Clear state from session
    delete (req.session as OAuthSessionData).oauthState;

    if (!config.microsoftClientId || !config.microsoftClientSecret) {
      return res.redirect(
        `${config.frontendUrl}/login?error=microsoft_not_configured`,
      );
    }

    // Exchange authorization code for tokens
    const tokenRes = await fetch(
      "https://login.microsoftonline.com/common/oauth2/v2.0/token",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: config.microsoftClientId,
          client_secret: config.microsoftClientSecret,
          code: String(code),
          redirect_uri: `${config.oauthRedirectBase}/api/auth/microsoft/callback`,
          grant_type: "authorization_code",
        }),
      },
    );
    const tokenData = (await tokenRes.json()) as MicrosoftTokenResponse;

    if (!tokenData.access_token) {
      return res.redirect(
        `${config.frontendUrl}/login?error=microsoft_token_failed`,
      );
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

    const user = findOrCreateOAuthUser(email, graphUser.displayName ?? email);
    issueOAuthSession(res, user);
  }),
);

export default router;
