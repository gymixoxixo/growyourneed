import fs from "node:fs";
import path from "node:path";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import { qRun } from "../backend/db-query";
import dataRouter from "../backend/routes/data";
import supportRouter from "../backend/routes/support";
import { SCHOOL_DATA_BACKUP_DIR } from "../backend/services/school-data-export";
import { upsertSchoolSetting } from "../backend/services/school-settings";
import type { BackupDeleteResponse } from "../shared/data-management";
import { type SchoolDataSnapshot, schoolDataExportTables } from "../shared/data-management";
import {
  buildApp,
  cleanTable,
  cleanupSchoolWorkspace,
  cleanupUser,
  createTestUser,
} from "./helpers";

interface BackupFileRow {
  file_path: string;
}

const SCHOOL_ID = "data-management-school";
const OTHER_SCHOOL_ID = "data-management-other-school";
const app = buildApp(
  { path: "/api/data", router: dataRouter },
  { path: "/api/support", router: supportRouter },
);

let adminToken = "";
let teacherToken = "";
let schoollessAdminToken = "";
let schoollessAdminId = "";

function removeBackupFiles(): void {
  const rows = db
    .prepare("SELECT file_path FROM backups WHERE school_id = ?")
    .all(SCHOOL_ID) as BackupFileRow[];

  for (const row of rows) {
    const filePath = path.join(SCHOOL_DATA_BACKUP_DIR, row.file_path);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
}

async function clearDataSettings(): Promise<void> {
  await qRun("DELETE FROM settings WHERE school_id IN (?, ?)", [SCHOOL_ID, OTHER_SCHOOL_ID]);
}

beforeAll(async () => {
  cleanupSchoolWorkspace(SCHOOL_ID);
  cleanupSchoolWorkspace(OTHER_SCHOOL_ID);
  await clearDataSettings();
  const admin = createTestUser({
    role: "admin",
    school_id: SCHOOL_ID,
    email: "data-admin@example.edu",
    name: "Data Admin",
  });
  const teacher = createTestUser({
    role: "teacher",
    school_id: SCHOOL_ID,
    email: "data-teacher@example.edu",
    name: "Data Teacher",
  });
  const schoollessAdmin = createTestUser({
    role: "admin",
    school_id: null,
    email: "data-schoolless-admin@example.edu",
    name: "Schoolless Data Admin",
  });
  adminToken = admin.token;
  teacherToken = teacher.token;
  schoollessAdminToken = schoollessAdmin.token;
  schoollessAdminId = schoollessAdmin.id;
});

afterAll(async () => {
  removeBackupFiles();
  cleanTable("backups", SCHOOL_ID);
  await clearDataSettings();
  cleanupSchoolWorkspace(SCHOOL_ID);
  cleanupSchoolWorkspace(OTHER_SCHOOL_ID);
  cleanupUser(schoollessAdminId);
});

describe("school admin data management", () => {
  it("lists, upserts, and counts only the signed-in school's data settings", async () => {
    await upsertSchoolSetting(SCHOOL_ID, "retention_window_days", "90");
    await upsertSchoolSetting(OTHER_SCHOOL_ID, "retention_window_days", "7");

    const listRes = await request(app)
      .get("/api/data")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body).toEqual({
      status: "success",
      data: expect.arrayContaining([
        { key: "retention_window_days", value: "90", school_id: SCHOOL_ID },
      ]),
    });
    expect(listRes.body.data).not.toContainEqual({
      key: "retention_window_days",
      value: "7",
      school_id: OTHER_SCHOOL_ID,
    });

    const upsertRes = await request(app)
      .post("/api/data")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ key: "retention_window_days", value: "120" });

    expect(upsertRes.status).toBe(200);
    expect(upsertRes.body).toEqual({
      status: "success",
      data: { key: "retention_window_days", school_id: SCHOOL_ID },
    });

    const updatedRes = await request(app)
      .get("/api/data")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(updatedRes.body.data).toContainEqual({
      key: "retention_window_days",
      value: "120",
      school_id: SCHOOL_ID,
    });

    const statsRes = await request(app)
      .get("/api/data/stats")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data).toEqual(
      expect.objectContaining({
        engine: "SQLite",
        settings_count: expect.any(Number),
        multi_tenant: true,
      }),
    );
    expect(statsRes.body.data.settings_count).toBeGreaterThanOrEqual(1);
  });

  it("reports database integration status from the active database engine", async () => {
    const res = await request(app)
      .get("/api/data/integrations")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "SQLite Database",
          connected: true,
        }),
      ]),
    );
  });

  it("exports an explicit school snapshot without browser-download auth secrets", async () => {
    const res = await request(app)
      .get("/api/data/export-all")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const snapshot = res.body as SchoolDataSnapshot;
    expect(snapshot.schema_version).toBe(1);
    expect(snapshot.school_id).toBe(SCHOOL_ID);
    expect(snapshot.table_count).toBe(schoolDataExportTables.length);
    expect(snapshot.tables.users?.length).toBeGreaterThanOrEqual(1);

    const exportedUser = snapshot.tables.users?.find(
      (user) => user.email === "data-admin@example.edu",
    );
    expect(exportedUser).toBeDefined();
    expect(exportedUser).not.toHaveProperty("password");
    expect(exportedUser).not.toHaveProperty("refresh_token");
    expect(exportedUser).not.toHaveProperty("password_reset_token");

    const audit = db
      .prepare(
        "SELECT details FROM audit_logs WHERE school_id = ? AND action = 'EXPORT' ORDER BY created_at DESC LIMIT 1",
      )
      .get(SCHOOL_ID) as { details: string | null } | undefined;
    expect(audit?.details).toContain("Full school data export");
  });

  it("creates, downloads, and deletes route-backed backups with the same snapshot contract", async () => {
    const createRes = await request(app)
      .post("/api/data/backups")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    expect(createRes.status).toBe(201);
    const backup = createRes.body.data as {
      id: string;
      file_path: string;
      school_id: string;
      status: string;
    };
    expect(backup.school_id).toBe(SCHOOL_ID);
    expect(backup.status).toBe("completed");

    const backupPath = path.join(SCHOOL_DATA_BACKUP_DIR, backup.file_path);
    expect(fs.existsSync(backupPath)).toBe(true);

    const downloadRes = await request(app)
      .get(`/api/data/backups/${backup.id}/download`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(downloadRes.status).toBe(200);
    const snapshot = downloadRes.body as SchoolDataSnapshot;
    expect(snapshot.school_id).toBe(SCHOOL_ID);
    expect(snapshot.tables.users?.[0]).not.toHaveProperty("password");

    const deleteRes = await request(app)
      .delete(`/api/data/backups/${backup.id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: backup.id },
    } satisfies BackupDeleteResponse);
    expect(fs.existsSync(backupPath)).toBe(false);
  });

  it("keeps backup creation restricted to school admins", async () => {
    const res = await request(app)
      .post("/api/data/backups")
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({});

    expect(res.status).toBe(403);
  });

  it("keeps every school data-management endpoint restricted to admins", async () => {
    const endpoints = [
      "/api/data",
      "/api/data/stats",
      "/api/data/backups",
      "/api/data/export-all",
      "/api/data/integrations",
    ] as const;

    for (const endpoint of endpoints) {
      const res = await request(app).get(endpoint).set("Authorization", `Bearer ${teacherToken}`);

      expect(res.status).toBe(403);
    }
  });

  it("requires school context for data-management endpoints", async () => {
    const res = await request(app)
      .get("/api/data/backups")
      .set("Authorization", `Bearer ${schoollessAdminToken}`);

    expect(res.status).toBe(403);
    expect(res.body.message).toBe("School context is required");
  });

  it("validates backup route params and rejects unsupported filters", async () => {
    const invalidDownloadRes = await request(app)
      .get("/api/data/backups/not-a-uuid/download")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(invalidDownloadRes.status).toBe(400);

    const invalidDeleteRes = await request(app)
      .delete("/api/data/backups/not-a-uuid")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(invalidDeleteRes.status).toBe(400);

    const unsupportedFilterRes = await request(app)
      .get("/api/data/backups?school_id=other-school")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(unsupportedFilterRes.status).toBe(400);
  });

  it("supports the school account deletion request as a real support ticket", async () => {
    const res = await request(app)
      .post("/api/support/tickets")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        subject: "School account deletion request",
        category: "other",
        priority: "urgent",
        message:
          "Please review this school account deletion request from the admin data-management page.",
      });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      subject: "School account deletion request",
      category: "other",
      priority: "urgent",
      school_id: SCHOOL_ID,
      individual_account_id: null,
      status: "open",
    });
  });
});
