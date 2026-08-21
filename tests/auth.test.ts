import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import config from "../backend/config";
import db from "../backend/db";
import authRouter from "../backend/routes/auth";
import securityRouter from "../backend/routes/security";
import { getDemoLoginCredentials } from "./demo-auth-fixture";
import { buildApp, cleanTable, cleanupSchoolWorkspace } from "./helpers";

const SCHOOL = "test-auth-school";
let app: ReturnType<typeof buildApp>;
let resetToken: string;

const TEST_EMAIL = `auth-test-${Date.now()}@school.example`;
const TEST_PASSWORD = "SecurePass123!";
const DEFAULT_ADMIN_DEMO = getDemoLoginCredentials("admin");
const DEFAULT_PROVIDER_DEMO = getDemoLoginCredentials("provider");

describe("Auth API", () => {
  beforeAll(() => {
    app = buildApp(
      { path: "/api/auth", router: authRouter },
      { path: "/api/settings/security", router: securityRouter },
    );

    // Seed a real user with a hashed password for login tests
    const hash = bcrypt.hashSync(TEST_PASSWORD, 10);
    db.prepare(
      `INSERT OR IGNORE INTO users (id, email, password, name, role, school_id)
       VALUES ('auth-test-user-id', ?, ?, 'Auth Test User', 'admin', ?)`,
    ).run(TEST_EMAIL, hash, SCHOOL);
  });

  afterAll(() => {
    db.prepare("DELETE FROM oauth_handoffs WHERE user_id = 'auth-test-user-id'").run();
    db.prepare("DELETE FROM session_registry WHERE user_id = 'auth-test-user-id'").run();
    db.prepare(`DELETE FROM users WHERE email = ?`).run(TEST_EMAIL);
    cleanTable("users", SCHOOL);
  });

  // ── Login ──────────────────────────────────────────
  describe("POST /api/auth/login", () => {
    it("returns 200 and token on valid credentials", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
      expect(typeof res.body.token).toBe("string");
      expect(res.body.user.email).toBe(TEST_EMAIL);
      expect(res.body.user.role).toBe("admin");
      // password must never appear in response
      expect(res.body.user.password).toBeUndefined();
    });

    it("keeps the seeded school admin demo bound to school_1", async () => {
      const res = await request(app).post("/api/auth/login").send(DEFAULT_ADMIN_DEMO);

      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe(DEFAULT_ADMIN_DEMO.email);
      expect(res.body.user.role).toBe("admin");
      expect(res.body.user.school_id).toBe("school_1");
      expect(res.body.user.is_super_admin).toBe(0);
    });

    it("keeps the provider demo separate from school tenants", async () => {
      const res = await request(app).post("/api/auth/login").send(DEFAULT_PROVIDER_DEMO);

      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe(DEFAULT_PROVIDER_DEMO.email);
      expect(res.body.user.role).toBe("provider");
      expect(res.body.user.school_id).toBeNull();
      expect(res.body.user.is_super_admin).toBe(1);
    });

    it("returns 401 on wrong password", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: TEST_EMAIL, password: "wrongpassword" });

      expect(res.status).toBe(401);
      expect(res.body.status).toBe("fail");
    });

    it("returns 401 on unknown email", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "nobody@nowhere.invalid", password: TEST_PASSWORD });

      expect(res.status).toBe(401);
    });

    it("returns 400 on missing fields", async () => {
      const res = await request(app).post("/api/auth/login").send({});
      expect(res.status).toBe(400);
    });
  });

  // ── Forgot Password ────────────────────────────────
  describe("POST /api/auth/register", () => {
    it("creates a personal individual account and allows the new account to log in", async () => {
      const email = `individual-register-${Date.now()}@example.com`;
      const password = "PersonalPass123!";
      let accountId: string | null = null;

      try {
        const registerRes = await request(app).post("/api/auth/register").send({
          name: "Individual Person",
          email,
          password,
        });

        expect(registerRes.status).toBe(201);
        expect(registerRes.body.status).toBe("success");
        expect(registerRes.body.data.role).toBe("individual");
        expect(registerRes.body.data.school_id).toBeNull();
        expect(typeof registerRes.body.data.individual_account_id).toBe("string");

        const created = db
          .prepare(
            `SELECT
               u.id as user_id,
               u.role,
               u.school_id,
               u.individual_account_id,
               ia.plan,
               ia.status,
               ia.billing_email,
               ia.display_name
             FROM users u
             JOIN individual_accounts ia ON ia.id = u.individual_account_id
             WHERE u.email = ?`,
          )
          .get(email) as
          | {
              user_id: string;
              role: string;
              school_id: string | null;
              individual_account_id: string;
              plan: string;
              status: string;
              billing_email: string;
              display_name: string;
            }
          | undefined;

        accountId = created?.individual_account_id ?? null;

        expect(created?.role).toBe("individual");
        expect(created?.school_id).toBeNull();
        expect(created?.plan).toBe("starter");
        expect(created?.status).toBe("active");
        expect(created?.billing_email).toBe(email);

        const loginRes = await request(app).post("/api/auth/login").send({ email, password });

        expect(loginRes.status).toBe(200);
        expect(loginRes.body.user.role).toBe("individual");
        expect(loginRes.body.user.school_id).toBeNull();
        expect(loginRes.body.user.individual_account_id).toBe(accountId);
      } finally {
        if (accountId) cleanupSchoolWorkspace(accountId);
      }
    });

    it("rejects duplicate emails without creating a second personal account", async () => {
      const email = `individual-duplicate-${Date.now()}@example.com`;
      let accountId: string | null = null;

      try {
        const firstRes = await request(app).post("/api/auth/register").send({
          name: "Duplicate User",
          email,
          password: "DuplicatePass123!",
        });

        accountId = firstRes.body?.data?.individual_account_id ?? null;
        expect(firstRes.status).toBe(201);

        const duplicateRes = await request(app).post("/api/auth/register").send({
          name: "Duplicate User",
          email,
          password: "DuplicatePass123!",
        });

        expect(duplicateRes.status).toBe(409);

        const userCount = (
          db.prepare("SELECT COUNT(*) as count FROM users WHERE email = ?").get(email) as
            | { count: number }
            | undefined
        )?.count;
        const accountCount = (
          db
            .prepare("SELECT COUNT(*) as count FROM individual_accounts WHERE billing_email = ?")
            .get(email) as { count: number } | undefined
        )?.count;

        expect(userCount).toBe(1);
        expect(accountCount).toBe(1);
      } finally {
        if (accountId) cleanupSchoolWorkspace(accountId);
      }
    });
  });

  describe("POST /api/auth/forgot-password", () => {
    it("returns 200 for any email (anti-enumeration)", async () => {
      const res = await request(app)
        .post("/api/auth/forgot-password")
        .send({ email: "nonexistent@example.com" });

      // Must NOT reveal whether email exists
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
      expect(res.body.message).toBeDefined();
    });

    it("stores hashed reset token when email exists", async () => {
      const res = await request(app).post("/api/auth/forgot-password").send({ email: TEST_EMAIL });

      expect(res.status).toBe(200);

      const row = db
        .prepare("SELECT password_reset_token, password_reset_expires FROM users WHERE email = ?")
        .get(TEST_EMAIL) as
        | { password_reset_token: string; password_reset_expires: string }
        | undefined;

      expect(row?.password_reset_token).toBeTruthy();
      expect(row?.password_reset_expires).toBeTruthy();
    });

    it("returns 400 on invalid email format", async () => {
      const res = await request(app)
        .post("/api/auth/forgot-password")
        .send({ email: "not-an-email" });

      expect(res.status).toBe(400);
    });
  });

  // ── Reset Password ─────────────────────────────────
  describe("POST /api/auth/reset-password", () => {
    beforeAll(() => {
      // Inject a known token directly into the DB for testing
      resetToken = crypto.randomBytes(32).toString("hex");
      const hashed = crypto.createHash("sha256").update(resetToken).digest("hex");
      const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      db.prepare(
        "UPDATE users SET password_reset_token = ?, password_reset_expires = ? WHERE email = ?",
      ).run(hashed, expires, TEST_EMAIL);
    });

    it("resets password with valid token", async () => {
      const newPassword = "NewSecurePass456!";
      const res = await request(app).post("/api/auth/reset-password").send({
        token: resetToken,
        newPassword,
      });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");

      // Verify token is cleared
      const row = db
        .prepare("SELECT password_reset_token FROM users WHERE email = ?")
        .get(TEST_EMAIL) as { password_reset_token: string | null } | undefined;
      expect(row?.password_reset_token).toBeNull();

      // Verify new password works
      const loginRes = await request(app)
        .post("/api/auth/login")
        .send({ email: TEST_EMAIL, password: newPassword });
      expect(loginRes.status).toBe(200);
    });

    it("returns 400 for invalid/expired token", async () => {
      const res = await request(app).post("/api/auth/reset-password").send({
        token: "completely-invalid-token",
        newPassword: "AnotherPass789!",
      });

      expect(res.status).toBe(400);
    });

    it("returns 400 when the reset token timestamp is expired", async () => {
      const expiredToken = crypto.randomBytes(32).toString("hex");
      const hashed = crypto.createHash("sha256").update(expiredToken).digest("hex");
      db.prepare(
        "UPDATE users SET password_reset_token = ?, password_reset_expires = ? WHERE email = ?",
      ).run(hashed, new Date(Date.now() - 60_000).toISOString(), TEST_EMAIL);

      const res = await request(app).post("/api/auth/reset-password").send({
        token: expiredToken,
        newPassword: "ExpiredPass789!",
      });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe("Invalid or expired reset token");
    });

    it("returns 400 when token is reused after reset", async () => {
      // Token was already consumed in the previous test
      const res = await request(app).post("/api/auth/reset-password").send({
        token: resetToken,
        newPassword: "ReusedPass000!",
      });

      expect(res.status).toBe(400);
    });

    it("returns 400 on missing fields", async () => {
      const res = await request(app).post("/api/auth/reset-password").send({ token: "some-token" }); // missing newPassword

      expect(res.status).toBe(400);
    });
  });

  describe("POST /api/auth/logout", () => {
    it("revokes the current refresh token and remains idempotent", async () => {
      const loginRes = await request(app).post("/api/auth/login").send(DEFAULT_ADMIN_DEMO);

      expect(loginRes.status).toBe(200);

      const logoutRes = await request(app)
        .post("/api/auth/logout")
        .set("Authorization", `Bearer ${loginRes.body.token}`)
        .send({ refreshToken: loginRes.body.refreshToken });

      expect(logoutRes.status).toBe(200);
      expect(logoutRes.body.status).toBe("success");

      const refreshRes = await request(app)
        .post("/api/auth/refresh-token")
        .send({ refreshToken: loginRes.body.refreshToken });

      expect(refreshRes.status).toBe(401);

      const secondLogoutRes = await request(app)
        .post("/api/auth/logout")
        .send({ refreshToken: loginRes.body.refreshToken });

      expect(secondLogoutRes.status).toBe(200);
      expect(secondLogoutRes.body.status).toBe("success");
    });

    it("rejects refresh and protected requests when the session registry row is expired", async () => {
      const loginRes = await request(app).post("/api/auth/login").send(DEFAULT_ADMIN_DEMO);

      expect(loginRes.status).toBe(200);

      const decoded = jwt.verify(loginRes.body.token, config.jwtSecret) as {
        sid?: string;
      };

      expect(typeof decoded.sid).toBe("string");
      const sessionId = decoded.sid as string;

      try {
        db.prepare(
          `UPDATE session_registry
           SET expires_at = ?
           WHERE id = ?`,
        ).run(new Date(Date.now() - 60_000).toISOString(), sessionId);

        const refreshRes = await request(app)
          .post("/api/auth/refresh-token")
          .send({ refreshToken: loginRes.body.refreshToken });

        expect(refreshRes.status).toBe(401);

        const meRes = await request(app)
          .get("/api/auth/me")
          .set("Authorization", `Bearer ${loginRes.body.token}`);

        expect(meRes.status).toBe(401);
      } finally {
        db.prepare("DELETE FROM session_registry WHERE id = ?").run(sessionId);
      }
    });
  });

  describe("POST /api/auth/oauth/complete", () => {
    it("exchanges a one-time handoff code exactly once", async () => {
      const code = crypto.randomBytes(16).toString("hex");
      const expiresAt = new Date(Date.now() + 60_000).toISOString();

      db.prepare(
        `INSERT INTO oauth_handoffs (code, user_id, expires_at)
         VALUES (?, 'auth-test-user-id', ?)`,
      ).run(code, expiresAt);

      const completeRes = await request(app).post("/api/auth/oauth/complete").send({ code });

      expect(completeRes.status).toBe(200);
      expect(completeRes.body.status).toBe("success");
      expect(typeof completeRes.body.token).toBe("string");
      expect(typeof completeRes.body.refreshToken).toBe("string");
      expect(completeRes.body.user.email).toBe(TEST_EMAIL);

      const reusedCodeRes = await request(app).post("/api/auth/oauth/complete").send({ code });

      expect(reusedCodeRes.status).toBe(400);
    });

    it("rejects expired OAuth handoff codes without consuming them", async () => {
      const code = crypto.randomBytes(16).toString("hex");
      const expiresAt = new Date(Date.now() - 60_000).toISOString();

      db.prepare(
        `INSERT INTO oauth_handoffs (code, user_id, expires_at)
         VALUES (?, 'auth-test-user-id', ?)`,
      ).run(code, expiresAt);

      const completeRes = await request(app).post("/api/auth/oauth/complete").send({ code });

      expect(completeRes.status).toBe(400);
      expect(completeRes.body.message).toBe("Invalid or expired OAuth handoff code.");

      const row = db.prepare("SELECT consumed_at FROM oauth_handoffs WHERE code = ?").get(code) as
        | { consumed_at: string | null }
        | undefined;
      expect(row?.consumed_at).toBeNull();
    });
  });

  describe("DELETE /api/settings/security/sessions/:id", () => {
    it("prevents refresh after an admin revokes a school session", async () => {
      const email = `session-admin-${Date.now()}@school.example`;
      const password = "SessionAdmin123!";
      const userId = crypto.randomUUID();
      const passwordHash = bcrypt.hashSync(password, 10);

      db.prepare(
        `INSERT INTO users (id, email, password, name, role, school_id)
         VALUES (?, ?, ?, 'Session Admin', 'admin', ?)`,
      ).run(userId, email, passwordHash, SCHOOL);

      try {
        const currentSessionRes = await request(app)
          .post("/api/auth/login")
          .send({ email, password });
        const targetSessionRes = await request(app)
          .post("/api/auth/login")
          .send({ email, password });

        expect(currentSessionRes.status).toBe(200);
        expect(targetSessionRes.status).toBe(200);

        const decoded = jwt.verify(targetSessionRes.body.token, config.jwtSecret) as {
          sid?: string;
        };

        expect(typeof decoded.sid).toBe("string");

        const revokeRes = await request(app)
          .delete(`/api/settings/security/sessions/${decoded.sid}`)
          .set("Authorization", `Bearer ${currentSessionRes.body.token}`);

        expect(revokeRes.status).toBe(200);
        expect(revokeRes.body.status).toBe("success");

        const refreshRes = await request(app)
          .post("/api/auth/refresh-token")
          .send({ refreshToken: targetSessionRes.body.refreshToken });

        expect(refreshRes.status).toBe(401);
      } finally {
        db.prepare("DELETE FROM session_registry WHERE user_id = ?").run(userId);
        db.prepare("DELETE FROM oauth_handoffs WHERE user_id = ?").run(userId);
        db.prepare("DELETE FROM users WHERE id = ?").run(userId);
      }
    });
  });
});
