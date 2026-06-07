import request from "supertest";
import { describe, expect, it } from "vitest";
import authRouter from "../backend/routes/auth";
import type {
  AccountProfileResponse,
  AccountProfileStatsResponse,
} from "../shared/account-profile";
import { buildApp, cleanupUser, createTestUser } from "./helpers";

const app = buildApp({ path: "/api/auth", router: authRouter });

describe("admin account profile API", () => {
  it("returns the signed-in admin profile in the shared envelope", async () => {
    const admin = createTestUser({
      role: "admin",
      school_id: "admin-profile-school-read",
      name: "Admin Profile Reader",
    });

    try {
      const res = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${admin.token}`);

      expect(res.status).toBe(200);
      const body = res.body as AccountProfileResponse;
      expect(body).toMatchObject({
        status: "success",
        data: {
          id: admin.id,
          email: admin.email,
          name: "Admin Profile Reader",
          role: "admin",
          school_id: "admin-profile-school-read",
          individual_account_id: null,
          is_super_admin: 0,
          email_verified: 0,
        },
      });
      expect(body.data.created_at).toEqual(expect.any(String));
      expect(body.data.updated_at).toEqual(expect.any(String));
    } finally {
      cleanupUser(admin.id);
    }
  });

  it("updates admin profile fields and rejects malformed profile payloads", async () => {
    const admin = createTestUser({
      role: "admin",
      school_id: "admin-profile-school-update",
      name: "Admin Profile Update",
    });

    try {
      const updateRes = await request(app)
        .patch("/api/auth/me")
        .set("Authorization", `Bearer ${admin.token}`)
        .send({
          name: "Updated Admin Profile",
          phone: "555-0100",
          avatar_url: "/uploads/avatars/admin-profile.png",
        });

      expect(updateRes.status).toBe(200);
      const body = updateRes.body as AccountProfileResponse;
      expect(body.data).toMatchObject({
        id: admin.id,
        name: "Updated Admin Profile",
        phone: "555-0100",
        avatar_url: "/uploads/avatars/admin-profile.png",
      });

      const emptyUpdateRes = await request(app)
        .patch("/api/auth/me")
        .set("Authorization", `Bearer ${admin.token}`)
        .send({});
      expect(emptyUpdateRes.status).toBe(400);

      const extraBodyRes = await request(app)
        .patch("/api/auth/me")
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ name: "Valid Name", status: "active" });
      expect(extraBodyRes.status).toBe(400);

      const unsafeAvatarRes = await request(app)
        .patch("/api/auth/me")
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ avatar_url: "javascript:alert(1)" });
      expect(unsafeAvatarRes.status).toBe(400);
    } finally {
      cleanupUser(admin.id);
    }
  });

  it("keeps auth profile shared for non-admin school users", async () => {
    const teacher = createTestUser({
      role: "teacher",
      school_id: "admin-profile-school-shared",
      name: "Teacher Profile User",
    });

    try {
      const res = await request(app)
        .patch("/api/auth/me")
        .set("Authorization", `Bearer ${teacher.token}`)
        .send({ name: "Teacher Profile Updated" });

      expect(res.status).toBe(200);
      const body = res.body as AccountProfileResponse;
      expect(body.data).toMatchObject({
        id: teacher.id,
        role: "teacher",
        name: "Teacher Profile Updated",
      });
    } finally {
      cleanupUser(teacher.id);
    }
  });

  it("validates profile read and stats requests strictly", async () => {
    const admin = createTestUser({
      role: "admin",
      school_id: "admin-profile-school-validation",
    });

    try {
      const badReadRes = await request(app)
        .get("/api/auth/me?school_id=other")
        .set("Authorization", `Bearer ${admin.token}`);
      expect(badReadRes.status).toBe(400);

      const statsRes = await request(app)
        .get("/api/auth/me/stats")
        .set("Authorization", `Bearer ${admin.token}`);
      expect(statsRes.status).toBe(200);
      const statsBody = statsRes.body as AccountProfileStatsResponse;
      expect(statsBody).toEqual({
        status: "success",
        data: {
          sessions: expect.any(Number),
          completion_rate: expect.any(Number),
          documents: expect.any(Number),
          days_active: expect.any(Number),
        },
      });

      const badStatsRes = await request(app)
        .get("/api/auth/me/stats?include=all")
        .set("Authorization", `Bearer ${admin.token}`);
      expect(badStatsRes.status).toBe(400);

      const badPatchQueryRes = await request(app)
        .patch("/api/auth/me?role=admin")
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ name: "Valid Admin Name" });
      expect(badPatchQueryRes.status).toBe(400);
    } finally {
      cleanupUser(admin.id);
    }
  });
});
