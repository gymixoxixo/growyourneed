import request from "supertest";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import adminFooterAppsRouter from "../backend/routes/admin/apps";
import parentFooterAppsRouter from "../backend/routes/parent/apps";
import providerFooterAppsRouter from "../backend/routes/provider/apps";
import studentFooterAppsRouter from "../backend/routes/student/apps";
import teacherFooterAppsRouter from "../backend/routes/teacher/apps";
import { buildApp, cleanupSchoolWorkspace, cleanupUser, createTestUser } from "./helpers";

let app: ReturnType<typeof buildApp>;
const createdUserIds = new Set<string>();
const createdSchoolIds = new Set<string>();

describe("Multi-role footer apps", () => {
  beforeAll(() => {
    app = buildApp(
      { path: "/api/provider/apps", router: providerFooterAppsRouter },
      { path: "/api/teacher/apps", router: teacherFooterAppsRouter },
      { path: "/api/student/apps", router: studentFooterAppsRouter },
      { path: "/api/parent/apps", router: parentFooterAppsRouter },
      { path: "/api/admin/apps", router: adminFooterAppsRouter },
    );
  });

  afterEach(() => {
    for (const userId of createdUserIds) {
      cleanupUser(userId);
    }
    createdUserIds.clear();

    for (const schoolId of createdSchoolIds) {
      cleanupSchoolWorkspace(schoolId);
    }
    createdSchoolIds.clear();
  });

  it("supports unavailable footer apps and state mutations for provider, teacher, student, and admin", async () => {
    const schoolId = "footer-school-ops";
    createdSchoolIds.add(schoolId);

    const cases = [
      {
        label: "provider",
        apiBase: "/api/provider/apps",
        user: createTestUser({
          role: "provider",
          school_id: null,
          is_super_admin: 1,
          email: `provider-footer-${Date.now()}@example.com`,
        }),
      },
      {
        label: "teacher",
        apiBase: "/api/teacher/apps",
        user: createTestUser({
          role: "teacher",
          school_id: schoolId,
          email: `teacher-footer-${Date.now()}@example.com`,
        }),
      },
      {
        label: "student",
        apiBase: "/api/student/apps",
        user: createTestUser({
          role: "student",
          school_id: schoolId,
          email: `student-footer-${Date.now()}@example.com`,
        }),
      },
      {
        label: "parent",
        apiBase: "/api/parent/apps",
        user: createTestUser({
          role: "parent",
          school_id: schoolId,
          email: `parent-footer-${Date.now()}@example.com`,
        }),
      },
      {
        label: "admin",
        apiBase: "/api/admin/apps",
        user: createTestUser({
          role: "admin",
          school_id: schoolId,
          email: `admin-footer-${Date.now()}@example.com`,
        }),
      },
    ] as const;

    for (const testCase of cases) {
      createdUserIds.add(testCase.user.id);

      const unavailableRes = await request(app)
        .get(`${testCase.apiBase}/media`)
        .set("Authorization", `Bearer ${testCase.user.token}`);

      expect(unavailableRes.status).toBe(200);
      expect(unavailableRes.body.status).toBe("success");
      expect(unavailableRes.body.data.provider_status.state).toBe("unavailable");
      expect(unavailableRes.body.data.provider_status.configured).toBe(false);
      expect(Array.isArray(unavailableRes.body.data.movies)).toBe(true);

      const preferenceRes = await request(app)
        .put(`${testCase.apiBase}/media/preferences`)
        .set("Authorization", `Bearer ${testCase.user.token}`)
        .send({ last_tab_id: "series" });

      expect(preferenceRes.status).toBe(200);
      expect(preferenceRes.body.data.last_tab_id).toBe("series");

      const readPreferenceRes = await request(app)
        .get(`${testCase.apiBase}/media/preferences`)
        .set("Authorization", `Bearer ${testCase.user.token}`);

      expect(readPreferenceRes.status).toBe(200);
      expect(readPreferenceRes.body.status).toBe("success");
      expect(readPreferenceRes.body.data.last_tab_id).toBe("series");

      const saveRes = await request(app)
        .post(`${testCase.apiBase}/media/saved-items`)
        .set("Authorization", `Bearer ${testCase.user.token}`)
        .send({
          tab_id: "movies",
          external_id: `media-${testCase.label}`,
          title: `${testCase.label} title`,
          subtitle: `${testCase.label} subtitle`,
        });

      expect(saveRes.status).toBe(201);
      expect(saveRes.body.data).toHaveLength(1);

      const readRes = await request(app)
        .get(`${testCase.apiBase}/media`)
        .set("Authorization", `Bearer ${testCase.user.token}`);

      expect(readRes.status).toBe(200);
      expect(readRes.body.data.preference.last_tab_id).toBe("series");
      expect(readRes.body.data.saved_items).toHaveLength(1);
      expect(readRes.body.data.saved_items[0].title).toBe(`${testCase.label} title`);

      const removeRes = await request(app)
        .delete(
          `${testCase.apiBase}/media/saved-items/${encodeURIComponent(`media-${testCase.label}`)}`,
        )
        .set("Authorization", `Bearer ${testCase.user.token}`);

      expect(removeRes.status).toBe(200);
      expect(removeRes.body.data).toHaveLength(0);
    }
  });

  it("keeps school-scoped footer app state isolated by role and user", async () => {
    const schoolId = "footer-school-isolation";
    createdSchoolIds.add(schoolId);

    const teacher = createTestUser({
      role: "teacher",
      school_id: schoolId,
      email: `teacher-isolation-${Date.now()}@example.com`,
    });
    const student = createTestUser({
      role: "student",
      school_id: schoolId,
      email: `student-isolation-${Date.now()}@example.com`,
    });
    const parent = createTestUser({
      role: "parent",
      school_id: schoolId,
      email: `parent-isolation-${Date.now()}@example.com`,
    });
    const admin = createTestUser({
      role: "admin",
      school_id: schoolId,
      email: `admin-isolation-${Date.now()}@example.com`,
    });

    createdUserIds.add(teacher.id);
    createdUserIds.add(student.id);
    createdUserIds.add(parent.id);
    createdUserIds.add(admin.id);

    await request(app)
      .post("/api/teacher/apps/media/saved-items")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        tab_id: "movies",
        external_id: "shared-item",
        title: "Teacher item",
      });

    await request(app)
      .post("/api/student/apps/media/saved-items")
      .set("Authorization", `Bearer ${student.token}`)
      .send({
        tab_id: "movies",
        external_id: "shared-item",
        title: "Student item",
      });

    await request(app)
      .post("/api/parent/apps/media/saved-items")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        tab_id: "movies",
        external_id: "shared-item",
        title: "Parent item",
      });

    await request(app)
      .post("/api/admin/apps/media/saved-items")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        tab_id: "movies",
        external_id: "shared-item",
        title: "Admin item",
      });

    const teacherRead = await request(app)
      .get("/api/teacher/apps/media")
      .set("Authorization", `Bearer ${teacher.token}`);
    const studentRead = await request(app)
      .get("/api/student/apps/media")
      .set("Authorization", `Bearer ${student.token}`);
    const parentRead = await request(app)
      .get("/api/parent/apps/media")
      .set("Authorization", `Bearer ${parent.token}`);
    const adminRead = await request(app)
      .get("/api/admin/apps/media")
      .set("Authorization", `Bearer ${admin.token}`);

    expect(teacherRead.status).toBe(200);
    expect(studentRead.status).toBe(200);
    expect(parentRead.status).toBe(200);
    expect(adminRead.status).toBe(200);

    expect(teacherRead.body.data.saved_items).toHaveLength(1);
    expect(studentRead.body.data.saved_items).toHaveLength(1);
    expect(parentRead.body.data.saved_items).toHaveLength(1);
    expect(adminRead.body.data.saved_items).toHaveLength(1);

    expect(teacherRead.body.data.saved_items[0].title).toBe("Teacher item");
    expect(studentRead.body.data.saved_items[0].title).toBe("Student item");
    expect(parentRead.body.data.saved_items[0].title).toBe("Parent item");
    expect(adminRead.body.data.saved_items[0].title).toBe("Admin item");
  });
});
