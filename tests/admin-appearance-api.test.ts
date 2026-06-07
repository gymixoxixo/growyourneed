import request from "supertest";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import appearanceRouter from "../backend/routes/appearance";
import { buildApp, cleanupUser, createTestUser } from "./helpers";

const SCHOOL = "test-admin-appearance-school";
const OTHER_SCHOOL = "test-admin-appearance-other-school";

let app: ReturnType<typeof buildApp>;
let createdUserIds: string[] = [];

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function createAppearanceUser(
  overrides: Parameters<typeof createTestUser>[0],
) {
  const user = createTestUser(overrides);
  createdUserIds.push(user.id);
  return user;
}

function clearAppearanceSettings(): void {
  db.prepare(
    "DELETE FROM settings WHERE school_id IN (?, ?) AND key LIKE 'appearance_%'",
  ).run(SCHOOL, OTHER_SCHOOL);
}

describe("admin appearance settings API", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/settings/appearance",
      router: appearanceRouter,
    });
  });

  afterEach(() => {
    clearAppearanceSettings();
    for (const userId of createdUserIds) {
      cleanupUser(userId);
    }
    createdUserIds = [];
  });

  it("lets a school admin update, export, import, and reset appearance settings", async () => {
    const admin = createAppearanceUser({ role: "admin", school_id: SCHOOL });

    const update = await request(app)
      .post("/api/settings/appearance")
      .set(authHeader(admin.token))
      .send({
        primary_color: "#123456",
        custom_css: ".school-banner { color: #123456; }",
      });

    expect(update.status).toBe(200);
    expect(update.body).toEqual({ status: "success" });

    const read = await request(app)
      .get("/api/settings/appearance")
      .set(authHeader(admin.token));

    expect(read.status).toBe(200);
    expect(read.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        theme: "light",
        primary_color: "#123456",
        custom_css: ".school-banner { color: #123456; }",
      }),
    });

    const exported = await request(app)
      .get("/api/settings/appearance/export")
      .set(authHeader(admin.token));

    expect(exported.status).toBe(200);
    expect(exported.headers["content-disposition"]).toContain("theme-");
    expect(exported.body.status).toBe("success");
    expect(exported.body.data).toEqual(
      expect.objectContaining({
        primary_color: "#123456",
        custom_css: ".school-banner { color: #123456; }",
      }),
    );
    expect(exported.body.data).not.toHaveProperty("logo_url");
    expect(exported.body.data).not.toHaveProperty("favicon_url");

    const imported = await request(app)
      .post("/api/settings/appearance/import")
      .set(authHeader(admin.token))
      .send({
        primary_color: "#abcdef",
        custom_css: ".school-banner { color: #abcdef; }",
      });

    expect(imported.status).toBe(200);
    expect(imported.body.status).toBe("success");
    expect(imported.body.imported).toBe(2);
    expect(imported.body.data).toEqual(
      expect.objectContaining({
        primary_color: "#abcdef",
        custom_css: ".school-banner { color: #abcdef; }",
      }),
    );

    const reset = await request(app)
      .post("/api/settings/appearance/reset")
      .set(authHeader(admin.token))
      .send({});

    expect(reset.status).toBe(200);
    expect(reset.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        theme: "light",
        primary_color: "#4F46E5",
        custom_css: "",
      }),
    });
  });

  it("denies appearance writes and theme portability to non-admin or schoolless users", async () => {
    const teacher = createAppearanceUser({
      role: "teacher",
      school_id: SCHOOL,
    });
    const student = createAppearanceUser({
      role: "student",
      school_id: SCHOOL,
    });
    const noSchoolAdmin = createAppearanceUser({
      role: "admin",
      school_id: null,
    });

    const teacherWrite = await request(app)
      .post("/api/settings/appearance")
      .set(authHeader(teacher.token))
      .send({ primary_color: "#111111" });
    expect(teacherWrite.status).toBe(403);

    const studentExport = await request(app)
      .get("/api/settings/appearance/export")
      .set(authHeader(student.token));
    expect(studentExport.status).toBe(403);

    const schoollessWrite = await request(app)
      .post("/api/settings/appearance")
      .set(authHeader(noSchoolAdmin.token))
      .send({ primary_color: "#111111" });
    expect(schoollessWrite.status).toBe(403);
    expect(schoollessWrite.body.message).toBe("School context is required");
  });

  it("rejects unsupported appearance query params, keys, values, and empty payloads", async () => {
    const admin = createAppearanceUser({ role: "admin", school_id: SCHOOL });

    const exportQuery = await request(app)
      .get("/api/settings/appearance/export?preview=true")
      .set(authHeader(admin.token));
    expect(exportQuery.status).toBe(400);

    const unknownUpdateKey = await request(app)
      .post("/api/settings/appearance")
      .set(authHeader(admin.token))
      .send({ unsupported_key: "value" });
    expect(unknownUpdateKey.status).toBe(400);

    const emptyUpdate = await request(app)
      .post("/api/settings/appearance")
      .set(authHeader(admin.token))
      .send({});
    expect(emptyUpdate.status).toBe(400);

    const assetImport = await request(app)
      .post("/api/settings/appearance/import")
      .set(authHeader(admin.token))
      .send({ logo_url: "/uploads/general/logo.png" });
    expect(assetImport.status).toBe(400);

    const malformedImport = await request(app)
      .post("/api/settings/appearance/import")
      .set(authHeader(admin.token))
      .send({ primary_color: 123 });
    expect(malformedImport.status).toBe(400);

    const resetQuery = await request(app)
      .post("/api/settings/appearance/reset?force=true")
      .set(authHeader(admin.token))
      .send({});
    expect(resetQuery.status).toBe(400);
  });
});
