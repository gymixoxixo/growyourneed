import fs from "node:fs";
import path from "node:path";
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

function createAppearanceUser(overrides: Parameters<typeof createTestUser>[0]) {
  const user = createTestUser(overrides);
  createdUserIds.push(user.id);
  return user;
}

function clearAppearanceSettings(): void {
  db.prepare("DELETE FROM settings WHERE school_id IN (?, ?) AND key LIKE 'appearance_%'").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
}

function clearAppearanceUploads(): void {
  const rows = db
    .prepare("SELECT storage_key FROM uploaded_files WHERE school_id IN (?, ?)")
    .all(SCHOOL, OTHER_SCHOOL) as Array<{ storage_key: string | null }>;
  const uploadsRoot = path.resolve(process.cwd(), "uploads");

  for (const row of rows) {
    if (!row.storage_key) {
      continue;
    }

    const filePath = path.resolve(uploadsRoot, row.storage_key);
    if (filePath.startsWith(`${uploadsRoot}${path.sep}`) && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  db.prepare("DELETE FROM uploaded_files WHERE school_id IN (?, ?)").run(SCHOOL, OTHER_SCHOOL);
}

describe("admin appearance settings API", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/settings/appearance",
      router: appearanceRouter,
    });
  });

  afterEach(() => {
    clearAppearanceUploads();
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

    const read = await request(app).get("/api/settings/appearance").set(authHeader(admin.token));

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

  it("persists logo and favicon uploads with school-scoped metadata", async () => {
    const admin = createAppearanceUser({ role: "admin", school_id: SCHOOL });

    const logo = await request(app)
      .post("/api/settings/appearance/logo")
      .set(authHeader(admin.token))
      .attach("file", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" />'), {
        filename: "brand.svg",
        contentType: "image/svg+xml",
      });

    expect(logo.status).toBe(200);
    expect(logo.body).toEqual({
      status: "success",
      data: {
        url: expect.stringMatching(/^\/uploads\/general\/.+\.svg$/),
      },
    });

    const favicon = await request(app)
      .post("/api/settings/appearance/favicon")
      .set(authHeader(admin.token))
      .attach("file", Buffer.from([0, 0, 1, 0]), {
        filename: "favicon.ico",
        contentType: "image/x-icon",
      });

    expect(favicon.status).toBe(200);
    expect(favicon.body).toEqual({
      status: "success",
      data: {
        url: expect.stringMatching(/^\/uploads\/general\/.+\.ico$/),
      },
    });

    const settings = db
      .prepare(
        `SELECT key, value
         FROM settings
         WHERE school_id = ?
           AND key IN ('appearance_logo_url', 'appearance_favicon_url')
         ORDER BY key`,
      )
      .all(SCHOOL) as Array<{ key: string; value: string }>;

    expect(settings).toEqual([
      { key: "appearance_favicon_url", value: favicon.body.data.url },
      { key: "appearance_logo_url", value: logo.body.data.url },
    ]);

    const uploadRows = db
      .prepare(
        `SELECT
           original_name,
           mime_type,
           category,
           file_url,
           storage_key,
           uploaded_by,
           school_id,
           individual_account_id,
           owner_type,
           owner_id,
           file_purpose
         FROM uploaded_files
         WHERE school_id = ?
         ORDER BY original_name`,
      )
      .all(SCHOOL) as Array<{
      original_name: string;
      mime_type: string;
      category: string;
      file_url: string;
      storage_key: string | null;
      uploaded_by: string | null;
      school_id: string | null;
      individual_account_id: string | null;
      owner_type: string | null;
      owner_id: string | null;
      file_purpose: string | null;
    }>;

    expect(uploadRows).toEqual([
      expect.objectContaining({
        original_name: "brand.svg",
        mime_type: "image/svg+xml",
        category: "general",
        file_url: logo.body.data.url,
        storage_key: expect.stringMatching(/^general\/.+\.svg$/),
        uploaded_by: admin.id,
        school_id: SCHOOL,
        individual_account_id: null,
        owner_type: "school",
        owner_id: SCHOOL,
        file_purpose: "general",
      }),
      expect.objectContaining({
        original_name: "favicon.ico",
        mime_type: "image/x-icon",
        category: "general",
        file_url: favicon.body.data.url,
        storage_key: expect.stringMatching(/^general\/.+\.ico$/),
        uploaded_by: admin.id,
        school_id: SCHOOL,
        individual_account_id: null,
        owner_type: "school",
        owner_id: SCHOOL,
        file_purpose: "general",
      }),
    ]);
  });
});
