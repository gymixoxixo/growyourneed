import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import announcementsRouter from "../backend/routes/announcements";
import parentAnnouncementsRouter from "../backend/routes/parent/announcements";
import teacherAnnouncementsRouter from "../backend/routes/teacher/announcements";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-announcements-school";

interface AnnouncementResponse {
  id: string;
  title: string;
  target_audience: string;
  priority: string;
  status: string;
  author_id: string | null;
}

interface CountRow {
  count: number;
}

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminId: string;
let parentToken: string;
let teacherToken: string;

describe("Announcements API", () => {
  beforeAll(() => {
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: "announcements-admin@test.edu",
      name: "Announcements Admin",
    });
    adminToken = admin.token;
    adminId = admin.id;

    parentToken = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: "announcements-parent@test.edu",
      name: "Announcements Parent",
    }).token;

    teacherToken = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "announcements-teacher@test.edu",
      name: "Announcements Teacher",
    }).token;

    app = buildApp(
      { path: "/api/announcements", router: announcementsRouter },
      { path: "/api/parent/announcements", router: parentAnnouncementsRouter },
      { path: "/api/teacher/announcements", router: teacherAnnouncementsRouter },
    );
  });

  afterAll(() => {
    cleanTable("notifications", SCHOOL);
    cleanTable("announcements", SCHOOL);
    cleanTable("users", SCHOOL);
  });

  it("lets admins create a draft and publish it with a status-only update", async () => {
    const createRes = await request(app)
      .post("/api/announcements")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "Parent Conference",
        content: "Conference schedule is ready.",
        target_audience: "parents",
        priority: "normal",
      });

    expect(createRes.status).toBe(201);
    const created = createRes.body.data as AnnouncementResponse;
    expect(created).toEqual(
      expect.objectContaining({
        author_id: adminId,
        status: "draft",
        target_audience: "parents",
      }),
    );

    const beforePublishRes = await request(app)
      .get("/api/parent/announcements")
      .set("Authorization", `Bearer ${parentToken}`);
    expect(beforePublishRes.status).toBe(200);
    expect(
      (beforePublishRes.body.data as AnnouncementResponse[]).some(
        (announcement) => announcement.id === created.id,
      ),
    ).toBe(false);

    const publishRes = await request(app)
      .put(`/api/announcements/${created.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "published" });

    expect(publishRes.status).toBe(200);
    expect(publishRes.body.data).toEqual(
      expect.objectContaining({
        id: created.id,
        status: "published",
      }),
    );

    const afterPublishRes = await request(app)
      .get("/api/parent/announcements")
      .set("Authorization", `Bearer ${parentToken}`);
    expect(afterPublishRes.status).toBe(200);
    expect(afterPublishRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: created.id,
          title: "Parent Conference",
          status: "published",
        }),
      ]),
    );
  });

  it("lets teachers publish a parent-visible announcement from the create endpoint", async () => {
    const teacherCreateRes = await request(app)
      .post("/api/teacher/announcements")
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        title: "Science Fair",
        content: "Parents are invited to the science fair.",
        target_audience: "parents",
        status: "published",
      });

    expect(teacherCreateRes.status).toBe(201);
    const created = teacherCreateRes.body.data as AnnouncementResponse;
    expect(created.status).toBe("published");

    const parentRes = await request(app)
      .get("/api/parent/announcements")
      .set("Authorization", `Bearer ${parentToken}`);
    expect(parentRes.status).toBe(200);
    expect(parentRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: created.id,
          title: "Science Fair",
          status: "published",
        }),
      ]),
    );
  });

  it("blocks non-parent and unsupported parent announcement requests", async () => {
    const teacherAsParentRes = await request(app)
      .get("/api/parent/announcements")
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(teacherAsParentRes.status).toBe(403);

    const invalidQueryRes = await request(app)
      .get("/api/parent/announcements?target_audience=parents")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(invalidQueryRes.status).toBe(400);
  });

  it("keeps teacher announcement defaults and avoids duplicate publish notifications", async () => {
    const teacherCreateRes = await request(app)
      .post("/api/teacher/announcements")
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        title: "Teacher Defaults",
        content: "Default audience and priority should be stable.",
      });

    expect(teacherCreateRes.status).toBe(201);
    const created = teacherCreateRes.body.data as AnnouncementResponse;
    expect(created).toEqual(
      expect.objectContaining({
        status: "draft",
        target_audience: "all",
        priority: "normal",
      }),
    );

    const firstPublishRes = await request(app)
      .put(`/api/teacher/announcements/${created.id}/publish`)
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(firstPublishRes.status).toBe(200);
    expect(firstPublishRes.body.data.status).toBe("published");

    const secondPublishRes = await request(app)
      .put(`/api/teacher/announcements/${created.id}/publish`)
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(secondPublishRes.status).toBe(200);
    expect(secondPublishRes.body.data.status).toBe("published");

    const notificationCount = db
      .prepare(
        "SELECT COUNT(*) AS count FROM notifications WHERE school_id = ? AND title = ?",
      )
      .get(SCHOOL, "Teacher Defaults") as CountRow;

    expect(notificationCount.count).toBe(1);
  });
});
