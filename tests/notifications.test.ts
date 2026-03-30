import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import notificationsRouter from "../backend/routes/notifications";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-notif-school";
let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminId: string;
let notifId: string;

describe("Notifications API", () => {
  beforeAll(() => {
    const admin = createTestUser({ role: "admin", school_id: SCHOOL });
    adminToken = admin.token;
    adminId = admin.id;
    app = buildApp({
      path: "/api/notifications",
      router: notificationsRouter,
    });
  });

  afterAll(() => {
    cleanTable("notifications", SCHOOL);
    cleanTable("users", SCHOOL);
  });

  it("returns empty list initially", async () => {
    const res = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
  });

  it("creates a notification", async () => {
    const res = await request(app)
      .post("/api/notifications")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "Test Alert",
        message: "This is a test notification",
        type: "info",
      });
    expect(res.status).toBe(201);
    expect(res.body.data.id).toBeDefined();
    notifId = res.body.data.id;
  });

  it("marks a notification as read", async () => {
    const res = await request(app)
      .patch(`/api/notifications/${notifId}/read`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
  });

  it("marks all as read", async () => {
    const res = await request(app)
      .patch("/api/notifications/read-all")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
  });

  it("deletes a notification", async () => {
    const res = await request(app)
      .delete(`/api/notifications/${notifId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
  });
});
