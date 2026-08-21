import request from "supertest";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import usersRouter from "../backend/routes/users";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-users-school";
const FORBIDDEN_ROLES = ["admin", "provider", "individual"] as const;

let app: ReturnType<typeof buildApp>;
const transientUserIds = new Set<string>();

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function trackUserId(id: string) {
  transientUserIds.add(id);
}

function uniqueEmail(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`;
}

function registerAllowedAccountCreationTest() {
  it("allows school admins to create teacher, parent, and student accounts", async () => {
    const schoolAdmin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: uniqueEmail("school-admin"),
    });

    for (const role of ["teacher", "parent", "student"] as const) {
      const email = uniqueEmail(role);
      const res = await request(app)
        .post("/api/users")
        .set(authHeader(schoolAdmin.token))
        .send({
          email,
          password: "StrongPass123!",
          role,
          name: `${role} account`,
        });

      expect(res.status).toBe(201);
      expect(res.body.status).toBe("success");
      expect(res.body.data.role).toBe(role);
      expect(res.body.data.school_id).toBe(SCHOOL);

      const created = db.prepare("SELECT role, school_id FROM users WHERE email = ?").get(email) as
        | { role: string; school_id: string }
        | undefined;

      expect(created?.role).toBe(role);
      expect(created?.school_id).toBe(SCHOOL);
    }
  });
}

function registerForbiddenAccountCreationTest() {
  it("rejects school-admin attempts to create admin, provider, or individual accounts", async () => {
    const schoolAdmin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: uniqueEmail("school-admin-forbidden"),
    });

    for (const role of FORBIDDEN_ROLES) {
      const email = uniqueEmail(role);
      const res = await request(app)
        .post("/api/users")
        .set(authHeader(schoolAdmin.token))
        .send({
          email,
          password: "StrongPass123!",
          role,
          name: `${role} account`,
        });

      expect(res.status).toBe(400);

      const created = db
        .prepare("SELECT COUNT(*) as count FROM users WHERE email = ?")
        .get(email) as { count: number } | undefined;

      expect(created?.count).toBe(0);
    }
  });
}

function registerRoleMutationBoundaryTests() {
  it("rejects school-admin attempts to update a school user into a provider, admin, or individual account", async () => {
    const schoolAdmin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: uniqueEmail("school-admin-update"),
    });
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: uniqueEmail("teacher-update"),
    });

    for (const role of FORBIDDEN_ROLES) {
      const res = await request(app)
        .put(`/api/users/${teacher.id}`)
        .set(authHeader(schoolAdmin.token))
        .send({ role });

      expect(res.status).toBe(400);

      const persisted = db.prepare("SELECT role FROM users WHERE id = ?").get(teacher.id) as
        | { role: string }
        | undefined;

      expect(persisted?.role).toBe("teacher");
    }
  });
}

function registerRouteAccessBoundaryTests() {
  it("blocks provider users from the school-admin users route", async () => {
    const provider = createTestUser({
      role: "provider",
      school_id: null,
      is_super_admin: 1,
      email: uniqueEmail("provider-users"),
    });
    trackUserId(provider.id);

    const res = await request(app)
      .post("/api/users")
      .set(authHeader(provider.token))
      .send({
        email: `teacher-from-provider-${Date.now()}@example.com`,
        password: "StrongPass123!",
        role: "teacher",
        name: "Teacher From Provider",
      });

    expect(res.status).toBe(403);
  });

  it("blocks individual users from the school-admin users route", async () => {
    const individual = createTestUser({
      role: "individual",
      school_id: null,
      individual_account_id: `test-individual-account-${Date.now()}`,
      email: uniqueEmail("individual-users"),
    });
    trackUserId(individual.id);

    const res = await request(app)
      .post("/api/users")
      .set(authHeader(individual.token))
      .send({
        email: `teacher-from-individual-${Date.now()}@example.com`,
        password: "StrongPass123!",
        role: "teacher",
        name: "Teacher From Individual",
      });

    expect(res.status).toBe(403);
  });
}

function registerListingBoundaryTests() {
  it("sorts listed users through the allowed sort map", async () => {
    const schoolAdmin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: uniqueEmail("school-admin-sort"),
    });

    createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: uniqueEmail("sort-zoe"),
      name: "sort-case Zoe",
    });
    createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: uniqueEmail("sort-ada"),
      name: "sort-case Ada",
    });

    const res = await request(app)
      .get("/api/users")
      .query({
        role: "teacher",
        search: "sort-case",
        sortBy: "name",
        sortDir: "asc",
      })
      .set(authHeader(schoolAdmin.token));

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(res.body.data.map((user: { name: string }) => user.name)).toEqual([
      "sort-case Ada",
      "sort-case Zoe",
    ]);
  });

  it("rejects invalid user sort keys before query execution", async () => {
    const schoolAdmin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: uniqueEmail("school-admin-invalid-sort"),
    });

    const res = await request(app)
      .get("/api/users")
      .query({ sortBy: "password" })
      .set(authHeader(schoolAdmin.token));

    expect(res.status).toBe(400);
    expect(res.body.status).toBe("fail");
  });
}

function deleteTransientUsers() {
  const deleteUserById = db.prepare("DELETE FROM users WHERE id = ?");
  for (const id of transientUserIds) {
    deleteUserById.run(id);
  }
  transientUserIds.clear();
}

describe("Users API role boundaries", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/users", router: usersRouter });
  });

  afterEach(() => {
    db.prepare("DELETE FROM audit_logs WHERE school_id = ?").run(SCHOOL);
    db.prepare("DELETE FROM users WHERE school_id = ?").run(SCHOOL);
    deleteTransientUsers();
  });

  registerAllowedAccountCreationTest();
  registerForbiddenAccountCreationTest();
  registerRoleMutationBoundaryTests();
  registerRouteAccessBoundaryTests();
  registerListingBoundaryTests();
});
