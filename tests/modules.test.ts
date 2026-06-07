import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import modulesRouter from "../backend/routes/modules";
import {
  platformModuleCatalog,
  type ModuleConfigListResponse,
  type ModuleConfigResponse,
  type ModuleConfig,
} from "../shared/modules";
import { buildApp, cleanTable, cleanupUser, createTestUser } from "./helpers";

const SCHOOL = "test-admin-modules-school";

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let teacherToken: string;
let schoollessAdminToken: string;
let schoollessAdminId: string;

const authHeader = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

function cleanModules(): void {
  cleanTable("module_config", SCHOOL);
}

describe("Settings Modules API", () => {
  beforeAll(() => {
    cleanModules();
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: "modules-admin@test.edu",
    });
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "modules-teacher@test.edu",
    });
    const schoollessAdmin = createTestUser({
      role: "admin",
      school_id: null,
      email: "modules-schoolless-admin@test.edu",
    });

    adminToken = admin.token;
    teacherToken = teacher.token;
    schoollessAdminToken = schoollessAdmin.token;
    schoollessAdminId = schoollessAdmin.id;
    app = buildApp({
      path: "/api/settings/modules",
      router: modulesRouter,
    });
  });

  afterAll(() => {
    cleanModules();
    cleanTable("users", SCHOOL);
    cleanupUser(schoollessAdminId);
  });

  it("lists the shared module catalog as enabled by default", async () => {
    const res = await request(app)
      .get("/api/settings/modules")
      .set(authHeader(adminToken));

    expect(res.status).toBe(200);
    const body = res.body as ModuleConfigListResponse;
    expect(body.status).toBe("success");
    const modules = body.data;
    expect(modules).toHaveLength(platformModuleCatalog.length);
    expect(modules[0]).toEqual({
      ...platformModuleCatalog[0],
      is_enabled: true,
      config_json: {},
      updated_at: null,
    });
    expect(Object.keys(modules[0])).not.toContain("module_key");
  });

  it("persists a module toggle and returns the exact module contract", async () => {
    const res = await request(app)
      .put("/api/settings/modules/finance")
      .set(authHeader(adminToken))
      .send({
        is_enabled: false,
        config_json: {
          disabled_reason: "Seasonal close",
          audit: { requested_by: "finance-office", confirmed: true },
        },
      });

    expect(res.status).toBe(200);
    const body = res.body as ModuleConfigResponse;
    expect(body).toMatchObject({
      status: "success",
      data: {
        key: "finance",
        label: "Finance",
        is_enabled: false,
        config_json: {
          disabled_reason: "Seasonal close",
          audit: { requested_by: "finance-office", confirmed: true },
        },
      },
    });
    expect(Object.keys(body.data)).not.toContain("module_key");

    const listRes = await request(app)
      .get("/api/settings/modules")
      .set(authHeader(adminToken));
    const listBody = listRes.body as ModuleConfigListResponse;
    const modules = listBody.data;
    expect(
      modules.find((module) => module.key === "finance")?.is_enabled,
    ).toBe(false);
  });

  it("preserves existing config JSON when toggling without a config payload", async () => {
    cleanModules();
    const seedConfig = {
      disabled_reason: "Term rollover",
      audit: { requested_by: "operations", confirmed: true },
    };

    const firstRes = await request(app)
      .put("/api/settings/modules/finance")
      .set(authHeader(adminToken))
      .send({
        is_enabled: false,
        config_json: seedConfig,
      });
    expect(firstRes.status).toBe(200);

    const toggleRes = await request(app)
      .put("/api/settings/modules/finance")
      .set(authHeader(adminToken))
      .send({ is_enabled: true });

    expect(toggleRes.status).toBe(200);
    const body = toggleRes.body as ModuleConfigResponse;
    expect(body.data.is_enabled).toBe(true);
    expect(body.data.config_json).toEqual(seedConfig);
  });

  it("rejects invalid config JSON shapes before SQLite writes", async () => {
    const res = await request(app)
      .put("/api/settings/modules/hr")
      .set(authHeader(adminToken))
      .send({
        is_enabled: true,
        config_json: ["not", "an", "object"],
      });

    expect(res.status).toBe(400);
  });

  it("keeps module configuration restricted to school admins", async () => {
    const res = await request(app)
      .get("/api/settings/modules")
      .set(authHeader(teacherToken));

    expect(res.status).toBe(403);
  });

  it("requires school context for module configuration", async () => {
    const res = await request(app)
      .get("/api/settings/modules")
      .set(authHeader(schoollessAdminToken));

    expect(res.status).toBe(403);
    expect(res.body.message).toBe("School context is required");
  });

  it("rejects unsupported queries, malformed keys, and unknown body fields", async () => {
    const badQueryRes = await request(app)
      .get("/api/settings/modules?school_id=other")
      .set(authHeader(adminToken));
    expect(badQueryRes.status).toBe(400);

    const badKeyRes = await request(app)
      .put("/api/settings/modules/not a module")
      .set(authHeader(adminToken))
      .send({ is_enabled: true });
    expect(badKeyRes.status).toBe(400);

    const badBodyRes = await request(app)
      .put("/api/settings/modules/finance")
      .set(authHeader(adminToken))
      .send({ is_enabled: true, unknown: "field" });
    expect(badBodyRes.status).toBe(400);
  });

  it("returns not found for unknown module keys", async () => {
    const res = await request(app)
      .put("/api/settings/modules/not-a-module")
      .set(authHeader(adminToken))
      .send({ is_enabled: false });

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({
      status: "fail",
      message: "Unknown module key",
    });
  });

  it("does not silently hide corrupted stored module config", async () => {
    cleanModules();
    db.prepare(
      `INSERT INTO module_config (
         id,
         module_key,
         is_enabled,
         config_json,
         school_id
       )
       VALUES (?, 'finance', 1, ?, ?)`,
    ).run(uuidv4(), "{bad-json", SCHOOL);

    const res = await request(app)
      .get("/api/settings/modules")
      .set(authHeader(adminToken));

    expect(res.status).toBe(500);
    expect(res.body.message).toBe(
      "Stored module configuration is invalid for finance",
    );
  });
});
