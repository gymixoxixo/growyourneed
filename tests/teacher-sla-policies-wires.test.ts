import fs from "fs";
import path from "path";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import userPreferencesRouter from "../backend/routes/user-preferences";
import type {
  TeacherSlaPoliciesPreference,
} from "../shared/teacher-message-preferences";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-teacher-sla-policies";

const app = buildApp({
  path: "/api/user-preferences",
  router: userPreferencesRouter,
});

function cleanTeacherSlaPoliciesTables() {
  db.prepare("DELETE FROM user_preferences WHERE school_id = ?").run(SCHOOL);
  db.prepare("DELETE FROM users WHERE school_id = ?").run(SCHOOL);
}

afterEach(() => {
  cleanTeacherSlaPoliciesTables();
});

describe("teacher SLA policy preference wires", () => {
  it("persists teacher SLA policies with defaults and per-user isolation", async () => {
    cleanTeacherSlaPoliciesTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "teacher-sla-primary@test.edu",
      name: "SLA Teacher",
    });
    const otherTeacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "teacher-sla-other@test.edu",
      name: "Other SLA Teacher",
    });

    const defaultsRes = await request(app)
      .get("/api/user-preferences/teacher_sla_policies")
      .set("Authorization", `Bearer ${teacher.token}`);

    expect(defaultsRes.status).toBe(200);
    expect(defaultsRes.body.status).toBe("success");
    expect(defaultsRes.body.data).toEqual({
      policies: [
        {
          id: "default_1",
          name: "Standard Response",
          responseTime: "24h",
          priority: "normal",
        },
        {
          id: "default_2",
          name: "Urgent Escalation",
          responseTime: "2h",
          priority: "high",
        },
      ],
      escalationRules: {
        escalateDeptHead: true,
        autoAssignUrgent: true,
      },
    });

    const saved: TeacherSlaPoliciesPreference = {
      policies: [
        {
          id: "policy-parent-reply",
          name: "Parent Reply",
          responseTime: "4h",
          priority: "normal",
        },
        {
          id: "policy-critical",
          name: "Critical Family Escalation",
          responseTime: "1h",
          priority: "critical",
        },
      ],
      escalationRules: {
        escalateDeptHead: false,
        autoAssignUrgent: true,
      },
    };

    const saveRes = await request(app)
      .put("/api/user-preferences/teacher_sla_policies")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({ preferences: saved });

    expect(saveRes.status).toBe(200);
    expect(saveRes.body).toEqual({ status: "success", data: saved });

    const storedRes = await request(app)
      .get("/api/user-preferences/teacher_sla_policies")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(storedRes.status).toBe(200);
    expect(storedRes.body.data).toEqual(saved);

    const otherTeacherRes = await request(app)
      .get("/api/user-preferences/teacher_sla_policies")
      .set("Authorization", `Bearer ${otherTeacher.token}`);
    expect(otherTeacherRes.status).toBe(200);
    expect(otherTeacherRes.body.data).toEqual(defaultsRes.body.data);
  });

  it("rejects malformed SLA policy payloads and non-teacher access", async () => {
    cleanTeacherSlaPoliciesTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "teacher-sla-invalid@test.edu",
      name: "Invalid SLA Teacher",
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: "teacher-sla-admin@test.edu",
      name: "SLA Admin",
    });
    const valid: TeacherSlaPoliciesPreference = {
      policies: [
        {
          id: "policy-valid",
          name: "Valid Policy",
          responseTime: "8h",
          priority: "low",
        },
      ],
      escalationRules: {
        escalateDeptHead: true,
        autoAssignUrgent: false,
      },
    };

    const badPriorityRes = await request(app)
      .put("/api/user-preferences/teacher_sla_policies")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          policies: [
            {
              ...valid.policies[0],
              priority: "emergency",
            },
          ],
        },
      });
    expect(badPriorityRes.status).toBe(400);

    const emptyNameRes = await request(app)
      .put("/api/user-preferences/teacher_sla_policies")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          policies: [
            {
              ...valid.policies[0],
              name: "",
            },
          ],
        },
      });
    expect(emptyNameRes.status).toBe(400);

    const unknownKeyRes = await request(app)
      .put("/api/user-preferences/teacher_sla_policies")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...valid,
          marketing: true,
        },
      });
    expect(unknownKeyRes.status).toBe(400);

    const adminRes = await request(app)
      .get("/api/user-preferences/teacher_sla_policies")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(403);
  });

  it("keeps the Teacher SLA page wired to typed hooks, UUID ids, and ConfirmModal", () => {
    const pagePath = path.join(
      process.cwd(),
      "src/pages/teacher/Messages/SlaPolicies/index.tsx",
    );
    const hookPath = path.join(
      process.cwd(),
      "src/hooks/teacher/useTeacherSlaPolicies.ts",
    );
    const page = fs.readFileSync(pagePath, "utf8");
    const hook = fs.readFileSync(hookPath, "utf8");

    expect(page).toContain("useTeacherSlaPolicies");
    expect(page).toContain("useUpdateTeacherSlaPolicies");
    expect(page).toContain("ConfirmModal");
    expect(page).toContain("uuidv4()");
    expect(page).not.toContain("Date.now()");
    expect(page).not.toContain("useUserPreferences");
    expect(page).not.toContain("useSaveUserPreferences");
    expect(hook).toContain("/user-preferences/teacher_sla_policies");
    expect(hook).toContain("TEACHER_SLA_POLICIES_QUERY_KEY");
  });
});
