import bcrypt from "bcryptjs";
import crypto from "crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import authRouter from "../backend/routes/auth";
import { buildApp, cleanTable, cleanupSchoolWorkspace } from "./helpers";

const SCHOOL = "test-auth-school";
let app: ReturnType<typeof buildApp>;
let resetToken: string;

const TEST_EMAIL = `auth-test-${Date.now()}@school.example`;
const TEST_PASSWORD = "SecurePass123!";

describe("Auth API", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/auth", router: authRouter });

    // Seed a real user with a hashed password for login tests
    const hash = bcrypt.hashSync(TEST_PASSWORD, 10);
    db.prepare(
      `INSERT OR IGNORE INTO users (id, email, password, name, role, school_id)
       VALUES ('auth-test-user-id', ?, ?, 'Auth Test User', 'admin', ?)`,
    ).run(TEST_EMAIL, hash, SCHOOL);
  });

  afterAll(() => {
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

        const loginRes = await request(app)
          .post("/api/auth/login")
          .send({ email, password });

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
          db
            .prepare("SELECT COUNT(*) as count FROM users WHERE email = ?")
            .get(email) as { count: number } | undefined
        )?.count;
        const accountCount = (
          db
            .prepare(
              "SELECT COUNT(*) as count FROM individual_accounts WHERE billing_email = ?",
            )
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
      const res = await request(app)
        .post("/api/auth/forgot-password")
        .send({ email: TEST_EMAIL });

      expect(res.status).toBe(200);

      const row = db
        .prepare(
          "SELECT password_reset_token, password_reset_expires FROM users WHERE email = ?",
        )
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
      const hashed = crypto
        .createHash("sha256")
        .update(resetToken)
        .digest("hex");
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

    it("returns 400 when token is reused after reset", async () => {
      // Token was already consumed in the previous test
      const res = await request(app).post("/api/auth/reset-password").send({
        token: resetToken,
        newPassword: "ReusedPass000!",
      });

      expect(res.status).toBe(400);
    });

    it("returns 400 on missing fields", async () => {
      const res = await request(app)
        .post("/api/auth/reset-password")
        .send({ token: "some-token" }); // missing newPassword

      expect(res.status).toBe(400);
    });
  });
});
