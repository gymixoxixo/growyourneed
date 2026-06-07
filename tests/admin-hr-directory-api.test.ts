import request from "supertest";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { v4 as uuidv4 } from "uuid";
import db from "../backend/db";
import usersRouter from "../backend/routes/users";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "admin-hr-directory-school";
const FOREIGN_SCHOOL = "admin-hr-directory-foreign-school";
const EMAIL_DOMAIN = "admin-hr-directory.test";

let app: ReturnType<typeof buildApp>;

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function uniqueEmail(prefix: string) {
  return `${prefix}-${uuidv4()}@${EMAIL_DOMAIN}`;
}

function responseUsers(body: {
  data: Array<{ role: string; school_id: string; email: string }>;
}) {
  return body.data;
}

describe("admin HR directory API contract", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/users", router: usersRouter });
  });

  afterEach(() => {
    db.prepare("DELETE FROM audit_logs WHERE school_id IN (?, ?)").run(
      SCHOOL,
      FOREIGN_SCHOOL,
    );
    db.prepare("DELETE FROM users WHERE school_id IN (?, ?)").run(
      SCHOOL,
      FOREIGN_SCHOOL,
    );
  });

  it("lists same-school teachers and staff through validated admin user filters", async () => {
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: uniqueEmail("admin"),
    });
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: uniqueEmail("teacher"),
    });
    const staff = createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: uniqueEmail("staff"),
    });
    createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: uniqueEmail("parent"),
    });
    createTestUser({
      role: "teacher",
      school_id: FOREIGN_SCHOOL,
      email: uniqueEmail("foreign-teacher"),
    });
    createTestUser({
      role: "staff",
      school_id: FOREIGN_SCHOOL,
      email: uniqueEmail("foreign-staff"),
    });

    const teacherRes = await request(app)
      .get("/api/users")
      .query({ role: "teacher", limit: 100, sortBy: "name", sortDir: "asc" })
      .set(auth(admin.token));
    const staffRes = await request(app)
      .get("/api/users")
      .query({ role: "staff", limit: 100, sortBy: "name", sortDir: "asc" })
      .set(auth(admin.token));
    const adminRoleRes = await request(app)
      .get("/api/users")
      .query({ role: "admin" })
      .set(auth(admin.token));

    expect(teacherRes.status).toBe(200);
    expect(teacherRes.body.status).toBe("success");
    expect(teacherRes.body.pagination.total).toBe(1);
    expect(responseUsers(teacherRes.body)).toEqual([
      expect.objectContaining({
        email: teacher.email,
        role: "teacher",
        school_id: SCHOOL,
      }),
    ]);

    expect(staffRes.status).toBe(200);
    expect(staffRes.body.status).toBe("success");
    expect(staffRes.body.pagination.total).toBe(1);
    expect(responseUsers(staffRes.body)).toEqual([
      expect.objectContaining({
        email: staff.email,
        role: "staff",
        school_id: SCHOOL,
      }),
    ]);

    expect(adminRoleRes.status).toBe(400);
  });

  it("denies HR directory user filters to non-admin roles", async () => {
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: uniqueEmail("teacher-denied"),
    });
    const staff = createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: uniqueEmail("staff-denied"),
    });

    for (const user of [teacher, staff]) {
      const res = await request(app)
        .get("/api/users")
        .query({ role: "staff" })
        .set(auth(user.token));

      expect(res.status).toBe(403);
    }
  });
});
