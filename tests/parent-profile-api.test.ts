import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import parentProfileRouter from "../backend/routes/parent/profile";
import type {
  ParentProfile,
  ParentProfileResponse,
} from "../shared/parent-profile";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-parent-profile-school";

const app = buildApp({
  path: "/api/parent/profile",
  router: parentProfileRouter,
});

function cleanParentProfileTables() {
  cleanTable("users", SCHOOL);
}

afterEach(() => {
  cleanParentProfileTables();
});

describe("Parent profile API", () => {
  it("models parent profile responses as strict success envelopes", () => {
    const response: ParentProfileResponse = {
      status: "success",
      data: {
        id: "parent-user-id",
        name: "Parent",
        email: "parent@example.com",
        role: "parent",
        phone: null,
        avatar_url: null,
        school_id: SCHOOL,
        created_at: "2026-06-01T00:00:00.000Z",
        updated_at: "2026-06-02T00:00:00.000Z",
      },
    };

    expect(response.data.role).toBe("parent");
  });

  it("returns and updates the signed-in parent's own profile", async () => {
    cleanParentProfileTables();
    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: "parent-profile@test.edu",
      name: "Original Parent",
    });

    const readRes = await request(app)
      .get("/api/parent/profile")
      .set("Authorization", `Bearer ${parent.token}`);

    expect(readRes.status).toBe(200);
    const profile = readRes.body.data as ParentProfile;
    expect(profile.role).toBe("parent");
    expect(readRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: parent.id,
        name: "Original Parent",
        email: "parent-profile@test.edu",
        role: "parent",
        school_id: SCHOOL,
      }),
    });

    const updateRes = await request(app)
      .put("/api/parent/profile")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        name: "Updated Parent",
        email: "updated-parent-profile@test.edu",
        phone: "555-0199",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: parent.id,
        name: "Updated Parent",
        email: "updated-parent-profile@test.edu",
        phone: "555-0199",
        role: "parent",
        school_id: SCHOOL,
      }),
    });

    const stored = db
      .prepare("SELECT name, email, phone FROM users WHERE id = ?")
      .get(parent.id) as
      | { name: string; email: string; phone: string | null }
      | undefined;

    expect(stored).toEqual({
      name: "Updated Parent",
      email: "updated-parent-profile@test.edu",
      phone: "555-0199",
    });
  });

  it("clears nullable profile fields instead of preserving stale values", async () => {
    cleanParentProfileTables();
    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: "parent-profile-nullable@test.edu",
      name: "Nullable Parent",
    });

    db.prepare(
      "UPDATE users SET phone = ?, avatar_url = ? WHERE id = ?",
    ).run("555-0123", "/uploads/avatars/parent-profile.png", parent.id);

    const nullRes = await request(app)
      .put("/api/parent/profile")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        phone: null,
        avatar_url: null,
      });

    expect(nullRes.status).toBe(200);
    expect(nullRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: parent.id,
        phone: null,
        avatar_url: null,
      }),
    });

    db.prepare(
      "UPDATE users SET phone = ?, avatar_url = ? WHERE id = ?",
    ).run("555-0456", "/uploads/avatars/parent-profile-reset.png", parent.id);

    const blankRes = await request(app)
      .put("/api/parent/profile")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        phone: "   ",
        avatar_url: "",
      });

    expect(blankRes.status).toBe(200);
    expect(blankRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: parent.id,
        phone: null,
        avatar_url: null,
      }),
    });

    const stored = db
      .prepare("SELECT phone, avatar_url FROM users WHERE id = ?")
      .get(parent.id) as
      | { phone: string | null; avatar_url: string | null }
      | undefined;

    expect(stored).toEqual({
      phone: null,
      avatar_url: null,
    });
  });

  it("rejects unsupported profile queries and update query parameters", async () => {
    cleanParentProfileTables();
    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: "parent-profile-query@test.edu",
      name: "Query Parent",
    });

    const readQueryRes = await request(app)
      .get("/api/parent/profile?include=children")
      .set("Authorization", `Bearer ${parent.token}`);

    expect(readQueryRes.status).toBe(400);

    const updateQueryRes = await request(app)
      .put("/api/parent/profile?include=children")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({ name: "Updated Query Parent" });

    expect(updateQueryRes.status).toBe(400);
  });

  it("rejects non-parent school users from the parent profile surface", async () => {
    cleanParentProfileTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "parent-profile-teacher@test.edu",
    });

    const [readRes, updateRes] = await Promise.all([
      request(app)
        .get("/api/parent/profile")
        .set("Authorization", `Bearer ${teacher.token}`),
      request(app)
        .put("/api/parent/profile")
        .set("Authorization", `Bearer ${teacher.token}`)
        .send({ name: "Teacher As Parent" }),
    ]);

    expect(readRes.status).toBe(403);
    expect(updateRes.status).toBe(403);
  });
});
