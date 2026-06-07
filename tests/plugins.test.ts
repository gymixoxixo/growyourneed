import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type {
  PluginListItem,
  PluginListResponse,
  PluginToggleApiResponse,
} from "../shared/plugins";
import pluginsRouter from "../backend/routes/plugins";
import { PluginManager } from "../backend/services/plugin-manager";
import { buildApp, cleanTable, cleanupUser, createTestUser } from "./helpers";

const SCHOOL = "test-plugins-school";
const EXAMPLE_PLUGIN_ID = "example-hello";

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let teacherToken: string;
let schoollessAdminToken: string;
let schoollessAdminId: string;

const authHeader = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

function findPlugin(plugins: PluginListItem[], id: string) {
  return plugins.find((plugin) => plugin.id === id);
}

describe("Settings Plugins API", () => {
  beforeAll(async () => {
    const admin = createTestUser({ role: "admin", school_id: SCHOOL });
    const teacher = createTestUser({ role: "teacher", school_id: SCHOOL });
    const schoollessAdmin = createTestUser({
      role: "admin",
      school_id: null,
      email: "plugins-schoolless-admin@test.edu",
    });
    adminToken = admin.token;
    teacherToken = teacher.token;
    schoollessAdminToken = schoollessAdmin.token;
    schoollessAdminId = schoollessAdmin.id;

    app = buildApp({
      path: "/api/settings/plugins",
      router: pluginsRouter,
    });
    await PluginManager.getInstance().initialize(app);
  });

  afterAll(async () => {
    const manager = PluginManager.getInstance();
    if (manager.hasPlugin(EXAMPLE_PLUGIN_ID)) {
      await manager.startPlugin(EXAMPLE_PLUGIN_ID);
    }
    cleanTable("users", SCHOOL);
    cleanupUser(schoollessAdminId);
  });

  it("lists loaded plugins for school admins", async () => {
    const res = await request(app)
      .get("/api/settings/plugins")
      .set(authHeader(adminToken));

    expect(res.status).toBe(200);
    const body = res.body as PluginListResponse;
    expect(body.status).toBe("success");
    const plugins = body.data;
    expect(findPlugin(plugins, EXAMPLE_PLUGIN_ID)).toEqual(
      expect.objectContaining({
        id: EXAMPLE_PLUGIN_ID,
        name: "Hello World Plugin",
        active: true,
      }),
    );
  });

  it("rejects plugin access for non-admin school users", async () => {
    const res = await request(app)
      .get("/api/settings/plugins")
      .set(authHeader(teacherToken));

    expect(res.status).toBe(403);
  });

  it("requires school context for plugin access", async () => {
    const res = await request(app)
      .get("/api/settings/plugins")
      .set(authHeader(schoollessAdminToken));

    expect(res.status).toBe(403);
    expect(res.body.message).toBe("School context is required");
  });

  it("rejects unsupported queries, malformed ids, and unknown toggle fields", async () => {
    const queryRes = await request(app)
      .get("/api/settings/plugins?school_id=other")
      .set(authHeader(adminToken));
    expect(queryRes.status).toBe(400);

    const badIdRes = await request(app)
      .post("/api/settings/plugins/not%20valid/toggle")
      .set(authHeader(adminToken))
      .send({ active: true });
    expect(badIdRes.status).toBe(400);

    const badBodyRes = await request(app)
      .post(`/api/settings/plugins/${EXAMPLE_PLUGIN_ID}/toggle`)
      .set(authHeader(adminToken))
      .send({ active: true, reason: "maintenance" });
    expect(badBodyRes.status).toBe(400);
  });

  it("requires a boolean active flag when toggling plugins", async () => {
    const res = await request(app)
      .post(`/api/settings/plugins/${EXAMPLE_PLUGIN_ID}/toggle`)
      .set(authHeader(adminToken))
      .send({ active: "false" });

    expect(res.status).toBe(400);
  });

  it("toggles plugin state and returns the updated contract", async () => {
    const stopRes = await request(app)
      .post(`/api/settings/plugins/${EXAMPLE_PLUGIN_ID}/toggle`)
      .set(authHeader(adminToken))
      .send({ active: false });

    expect(stopRes.status).toBe(200);
    expect(stopRes.body as PluginToggleApiResponse).toEqual({
      status: "success",
      data: { id: EXAMPLE_PLUGIN_ID, active: false },
    });

    const stoppedListRes = await request(app)
      .get("/api/settings/plugins")
      .set(authHeader(adminToken));
    const stoppedBody = stoppedListRes.body as PluginListResponse;
    const stoppedPlugins = stoppedBody.data;
    expect(findPlugin(stoppedPlugins, EXAMPLE_PLUGIN_ID)?.active).toBe(false);

    const startRes = await request(app)
      .post(`/api/settings/plugins/${EXAMPLE_PLUGIN_ID}/toggle`)
      .set(authHeader(adminToken))
      .send({ active: true });

    expect(startRes.status).toBe(200);
    expect(startRes.body as PluginToggleApiResponse).toEqual({
      status: "success",
      data: { id: EXAMPLE_PLUGIN_ID, active: true },
    });

    const startedListRes = await request(app)
      .get("/api/settings/plugins")
      .set(authHeader(adminToken));
    const startedBody = startedListRes.body as PluginListResponse;
    const startedPlugins = startedBody.data;
    expect(findPlugin(startedPlugins, EXAMPLE_PLUGIN_ID)?.active).toBe(true);
  });

  it("returns not found for unknown plugin ids", async () => {
    const res = await request(app)
      .post("/api/settings/plugins/missing-plugin/toggle")
      .set(authHeader(adminToken))
      .send({ active: true });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      status: "error",
      message: "Plugin not found",
    });
  });
});
