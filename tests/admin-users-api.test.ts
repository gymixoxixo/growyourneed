import request from "supertest";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { v4 as uuidv4 } from "uuid";
import db from "../backend/db";
import invitationsRouter from "../backend/routes/invitations";
import usersRouter from "../backend/routes/users";
import { buildApp, cleanupUser, createTestUser } from "./helpers";

const SCHOOL = "admin-users-school";
const FOREIGN_SCHOOL = "admin-users-foreign-school";
const EMAIL_DOMAIN = "admin-users.test";

let app: ReturnType<typeof buildApp>;
const trackedUserIds = new Set<string>();

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function uniqueEmail(prefix: string) {
  return `${prefix}-${uuidv4()}@${EMAIL_DOMAIN}`;
}

function trackUser(
  user: ReturnType<typeof createTestUser>,
): ReturnType<typeof createTestUser> {
  trackedUserIds.add(user.id);
  return user;
}

function createAdmin() {
  return createTestUser({
    role: "admin",
    school_id: SCHOOL,
    email: uniqueEmail("admin"),
  });
}

describe("Admin school users and invitations API", () => {
  beforeAll(() => {
    app = buildApp(
      { path: "/api/users", router: usersRouter },
      { path: "/api/invitations", router: invitationsRouter },
    );
  });

  afterEach(() => {
    db.prepare("DELETE FROM invitations WHERE school_id IN (?, ?)").run(
      SCHOOL,
      FOREIGN_SCHOOL,
    );
    db.prepare("DELETE FROM audit_logs WHERE school_id IN (?, ?)").run(
      SCHOOL,
      FOREIGN_SCHOOL,
    );
    db.prepare("DELETE FROM users WHERE school_id IN (?, ?)").run(
      SCHOOL,
      FOREIGN_SCHOOL,
    );

    for (const userId of trackedUserIds) {
      cleanupUser(userId);
    }
    trackedUserIds.clear();
  });

  it("lists only teacher, parent, and student users for the admin school", async () => {
    const admin = createAdmin();
    createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: uniqueEmail("teacher"),
    });
    createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: uniqueEmail("parent"),
    });
    createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: uniqueEmail("student"),
    });
    createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: uniqueEmail("staff"),
    });
    createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: uniqueEmail("other-admin"),
    });
    createTestUser({
      role: "teacher",
      school_id: FOREIGN_SCHOOL,
      email: uniqueEmail("foreign-teacher"),
    });

    const res = await request(app)
      .get("/api/users")
      .set(auth(admin.token));

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(res.body.data.map((user: { role: string }) => user.role).sort()).toEqual([
      "parent",
      "student",
      "teacher",
    ]);
    expect(res.body.pagination.total).toBe(3);

    const staffRes = await request(app)
      .get("/api/users")
      .query({ role: "staff" })
      .set(auth(admin.token));

    expect(staffRes.status).toBe(200);
    expect(staffRes.body.data).toHaveLength(1);
    expect(staffRes.body.data[0].role).toBe("staff");
  });

  it("returns system role permissions for school admins", async () => {
    const admin = createAdmin();

    const res = await request(app)
      .get("/api/users/role-permissions")
      .set(auth(admin.token));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "success",
      data: {
        groups: expect.arrayContaining([
          expect.objectContaining({
            key: "academics",
            label: "Academics",
            permissions: expect.arrayContaining([
              "view_courses",
              "manage_grades",
            ]),
          }),
        ]),
        roles: expect.arrayContaining([
          expect.objectContaining({
            role: "teacher",
            description: "Academic management",
            permissions: expect.arrayContaining([
              "view_students",
              "manage_attendance",
            ]),
          }),
          expect.objectContaining({
            role: "parent",
            permissions: ["view_students", "view_courses"],
          }),
          expect.objectContaining({
            role: "student",
            permissions: ["view_courses"],
          }),
        ]),
      },
    });
  });

  it("rejects unsupported user filters, bad IDs, unknown query keys, and empty updates", async () => {
    const admin = createAdmin();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: uniqueEmail("teacher"),
    });

    const unsupportedRole = await request(app)
      .get("/api/users")
      .query({ role: "admin" })
      .set(auth(admin.token));
    const unknownQuery = await request(app)
      .get("/api/users")
      .query({ surprise: "true" })
      .set(auth(admin.token));
    const unknownRolePermissionsQuery = await request(app)
      .get("/api/users/role-permissions")
      .query({ surprise: "true" })
      .set(auth(admin.token));
    const badId = await request(app)
      .get("/api/users/not-a-uuid")
      .set(auth(admin.token));
    const emptyUpdate = await request(app)
      .put(`/api/users/${teacher.id}`)
      .set(auth(admin.token))
      .send({});

    expect(unsupportedRole.status).toBe(400);
    expect(unknownQuery.status).toBe(400);
    expect(unknownRolePermissionsQuery.status).toBe(400);
    expect(badId.status).toBe(400);
    expect(emptyUpdate.status).toBe(400);
  });

  it("allows admins to create, update, reset, and delete managed school users", async () => {
    const admin = createAdmin();
    const email = uniqueEmail("created-teacher");

    const createRes = await request(app)
      .post("/api/users")
      .set(auth(admin.token))
      .send({
        email,
        password: "StrongPass123!",
        role: "teacher",
        name: "Created Teacher",
        phone: "555-0100",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.status).toBe("success");
    expect(createRes.body.data.email).toBe(email);
    expect(createRes.body.data.role).toBe("teacher");
    expect(createRes.body.data.school_id).toBe(SCHOOL);

    const userId = createRes.body.data.id as string;
    const updateRes = await request(app)
      .put(`/api/users/${userId}`)
      .set(auth(admin.token))
      .send({
        name: "Updated Teacher",
        phone: "",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.name).toBe("Updated Teacher");
    expect(updateRes.body.data.phone).toBeNull();

    const resetRes = await request(app)
      .patch(`/api/users/${userId}/reset-password`)
      .set(auth(admin.token))
      .send({ newPassword: "NewStrong123!" });

    expect(resetRes.status).toBe(200);
    expect(resetRes.body).toEqual({
      status: "success",
      data: { id: userId },
    });

    const deleteRes = await request(app)
      .delete(`/api/users/${userId}`)
      .set(auth(admin.token));

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: userId },
    });

    const deleted = db
      .prepare("SELECT id FROM users WHERE id = ?")
      .get(userId) as { id: string } | undefined;
    expect(deleted).toBeUndefined();
  });

  it("denies schoolless admins and non-admin roles", async () => {
    const schoollessAdmin = trackUser(
      createTestUser({
        role: "admin",
        school_id: null,
        email: uniqueEmail("schoolless-admin"),
      }),
    );
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: uniqueEmail("teacher-denied"),
    });
    const student = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: uniqueEmail("student-denied"),
    });
    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: uniqueEmail("parent-denied"),
    });
    const staff = createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: uniqueEmail("staff-denied"),
    });
    const provider = trackUser(
      createTestUser({
        role: "provider",
        school_id: null,
        is_super_admin: 1,
        email: uniqueEmail("provider-denied"),
      }),
    );

    const schoollessUsers = await request(app)
      .get("/api/users")
      .set(auth(schoollessAdmin.token));
    const schoollessRolePermissions = await request(app)
      .get("/api/users/role-permissions")
      .set(auth(schoollessAdmin.token));
    const schoollessInvitations = await request(app)
      .get("/api/invitations")
      .set(auth(schoollessAdmin.token));

    expect(schoollessUsers.status).toBe(403);
    expect(schoollessUsers.body.message).toContain(
      "School-scoped admin access required",
    );
    expect(schoollessRolePermissions.status).toBe(403);
    expect(schoollessRolePermissions.body.message).toContain(
      "School-scoped admin access required",
    );
    expect(schoollessInvitations.status).toBe(403);

    for (const user of [teacher, student, parent, staff, provider]) {
      const usersRes = await request(app)
        .get("/api/users")
        .set(auth(user.token));
      const rolePermissionsRes = await request(app)
        .get("/api/users/role-permissions")
        .set(auth(user.token));
      const invitationsRes = await request(app)
        .get("/api/invitations")
        .set(auth(user.token));

      expect(usersRes.status).toBe(403);
      expect(rolePermissionsRes.status).toBe(403);
      expect(invitationsRes.status).toBe(403);
    }
  });

  it("does not expose or mutate admin and staff accounts through managed-user endpoints", async () => {
    const admin = createAdmin();
    const otherAdmin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: uniqueEmail("same-school-admin"),
    });
    const staff = createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: uniqueEmail("same-school-staff"),
    });

    const readAdmin = await request(app)
      .get(`/api/users/${otherAdmin.id}`)
      .set(auth(admin.token));
    const updateStaff = await request(app)
      .put(`/api/users/${staff.id}`)
      .set(auth(admin.token))
      .send({ name: "Mutated Staff" });
    const resetStaff = await request(app)
      .patch(`/api/users/${staff.id}/reset-password`)
      .set(auth(admin.token))
      .send({ newPassword: "StaffStrong123!" });
    const deleteAdmin = await request(app)
      .delete(`/api/users/${otherAdmin.id}`)
      .set(auth(admin.token));

    expect(readAdmin.status).toBe(404);
    expect(updateStaff.status).toBe(404);
    expect(resetStaff.status).toBe(404);
    expect(deleteAdmin.status).toBe(404);

    const staffRow = db
      .prepare("SELECT name, role FROM users WHERE id = ?")
      .get(staff.id) as { name: string; role: string } | undefined;
    const adminRow = db
      .prepare("SELECT id, role FROM users WHERE id = ?")
      .get(otherAdmin.id) as { id: string; role: string } | undefined;

    expect(staffRow).toEqual({ name: staff.name, role: "staff" });
    expect(adminRow).toEqual({ id: otherAdmin.id, role: "admin" });
  });

  it("manages invitations with school scoping and exact response envelopes", async () => {
    const admin = createAdmin();
    const email = uniqueEmail("invite-parent");

    const createRes = await request(app)
      .post("/api/invitations")
      .set(auth(admin.token))
      .send({ email, role: "parent" });

    expect(createRes.status).toBe(201);
    expect(createRes.body.status).toBe("success");
    expect(createRes.body.data.email).toBe(email);
    expect(createRes.body.data.role).toBe("parent");
    expect(createRes.body.data.status).toBe("pending");
    expect(createRes.body.data.school_id).toBe(SCHOOL);

    const invitationId = createRes.body.data.id as string;
    const listRes = await request(app)
      .get("/api/invitations")
      .set(auth(admin.token));

    expect(listRes.status).toBe(200);
    expect(listRes.body.data.map((invitation: { id: string }) => invitation.id)).toEqual([
      invitationId,
    ]);

    const resendRes = await request(app)
      .put(`/api/invitations/${invitationId}/resend`)
      .set(auth(admin.token));

    expect(resendRes.status).toBe(200);
    expect(resendRes.body.data.id).toBe(invitationId);
    expect(resendRes.body.data.status).toBe("pending");

    const revokeRes = await request(app)
      .delete(`/api/invitations/${invitationId}`)
      .set(auth(admin.token));

    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body).toEqual({
      status: "success",
      data: { id: invitationId },
    });

    const revoked = db
      .prepare("SELECT status FROM invitations WHERE id = ?")
      .get(invitationId) as { status: string } | undefined;
    expect(revoked?.status).toBe("revoked");
  });

  it("rejects unsupported invitation roles, invalid invitation requests, and cross-school IDs", async () => {
    const admin = createAdmin();
    const foreignId = uuidv4();
    db.prepare(
      "INSERT INTO invitations (id, email, role, status, school_id) VALUES (?, ?, ?, ?, ?)",
    ).run(
      foreignId,
      uniqueEmail("foreign-invite"),
      "teacher",
      "pending",
      FOREIGN_SCHOOL,
    );

    for (const role of ["admin", "staff", "provider", "individual"]) {
      const res = await request(app)
        .post("/api/invitations")
        .set(auth(admin.token))
        .send({ email: uniqueEmail(`invite-${role}`), role });
      expect(res.status).toBe(400);
    }

    const invalidList = await request(app)
      .get("/api/invitations")
      .query({ role: "teacher" })
      .set(auth(admin.token));
    const invalidId = await request(app)
      .put("/api/invitations/not-a-uuid/resend")
      .set(auth(admin.token));
    const foreignResend = await request(app)
      .put(`/api/invitations/${foreignId}/resend`)
      .set(auth(admin.token));
    const foreignRevoke = await request(app)
      .delete(`/api/invitations/${foreignId}`)
      .set(auth(admin.token));

    expect(invalidList.status).toBe(400);
    expect(invalidId.status).toBe(400);
    expect(foreignResend.status).toBe(404);
    expect(foreignRevoke.status).toBe(404);
  });
});
