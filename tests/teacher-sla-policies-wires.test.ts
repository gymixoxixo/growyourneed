import fs from "node:fs";
import path from "node:path";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import userPreferencesRouter from "../backend/routes/user-preferences";
import type { TeacherSlaPoliciesPreference } from "../shared/teacher-message-preferences";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-teacher-sla-policies";

const app = buildApp({
  path: "/api/user-preferences",
  router: userPreferencesRouter,
});

const defaultTeacherSlaPolicies: TeacherSlaPoliciesPreference = {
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
};

const savedTeacherSlaPolicies: TeacherSlaPoliciesPreference = {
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

const validTeacherSlaPolicies: TeacherSlaPoliciesPreference = {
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

type TestUser = ReturnType<typeof createTestUser>;

function authorizationHeader(token: string) {
  return `Bearer ${token}`;
}

function cleanTeacherSlaPoliciesTables() {
  db.prepare("DELETE FROM user_preferences WHERE school_id = ?").run(SCHOOL);
  db.prepare("DELETE FROM users WHERE school_id = ?").run(SCHOOL);
}

function createTeacherSlaUser(role: "admin" | "teacher", email: string, name: string): TestUser {
  return createTestUser({
    role,
    school_id: SCHOOL,
    email,
    name,
  });
}

function fetchTeacherSlaPolicies(token: string) {
  return request(app)
    .get("/api/user-preferences/teacher_sla_policies")
    .set("Authorization", authorizationHeader(token));
}

function saveTeacherSlaPolicies(token: string, preferences: TeacherSlaPoliciesPreference) {
  return request(app)
    .put("/api/user-preferences/teacher_sla_policies")
    .set("Authorization", authorizationHeader(token))
    .send({ preferences });
}

type PreferenceResponse = Awaited<ReturnType<typeof fetchTeacherSlaPolicies>>;

function expectDefaultSlaPoliciesResponse(defaultsRes: PreferenceResponse) {
  expect(defaultsRes.status).toBe(200);
  expect(defaultsRes.body.status).toBe("success");
  expect(defaultsRes.body.data).toEqual(defaultTeacherSlaPolicies);
}

async function expectStoredSlaPolicies(token: string) {
  const storedRes = await fetchTeacherSlaPolicies(token);
  expect(storedRes.status).toBe(200);
  expect(storedRes.body.data).toEqual(savedTeacherSlaPolicies);
}

async function expectOtherTeacherSlaDefaults(token: string, defaultsRes: PreferenceResponse) {
  const otherTeacherRes = await fetchTeacherSlaPolicies(token);
  expect(otherTeacherRes.status).toBe(200);
  expect(otherTeacherRes.body.data).toEqual(defaultsRes.body.data);
}

async function persistSlaPoliciesWithIsolation() {
  cleanTeacherSlaPoliciesTables();
  const teacher = createTeacherSlaUser("teacher", "teacher-sla-primary@test.edu", "SLA Teacher");
  const otherTeacher = createTeacherSlaUser(
    "teacher",
    "teacher-sla-other@test.edu",
    "Other SLA Teacher",
  );
  const defaultsRes = await fetchTeacherSlaPolicies(teacher.token);
  expectDefaultSlaPoliciesResponse(defaultsRes);

  const saveRes = await saveTeacherSlaPolicies(teacher.token, savedTeacherSlaPolicies);
  expect(saveRes.status).toBe(200);
  expect(saveRes.body).toEqual({ status: "success", data: savedTeacherSlaPolicies });

  await expectStoredSlaPolicies(teacher.token);
  await expectOtherTeacherSlaDefaults(otherTeacher.token, defaultsRes);
}

async function expectBadSlaPriorityRejected(token: string) {
  const badPriorityRes = await request(app)
    .put("/api/user-preferences/teacher_sla_policies")
    .set("Authorization", authorizationHeader(token))
    .send({
      preferences: {
        ...validTeacherSlaPolicies,
        policies: [{ ...validTeacherSlaPolicies.policies[0], priority: "emergency" }],
      },
    });
  expect(badPriorityRes.status).toBe(400);
}

async function expectEmptySlaPolicyNameRejected(token: string) {
  const emptyNameRes = await request(app)
    .put("/api/user-preferences/teacher_sla_policies")
    .set("Authorization", authorizationHeader(token))
    .send({
      preferences: {
        ...validTeacherSlaPolicies,
        policies: [{ ...validTeacherSlaPolicies.policies[0], name: "" }],
      },
    });
  expect(emptyNameRes.status).toBe(400);
}

async function expectUnknownSlaPolicyKeysRejected(token: string) {
  const unknownKeyRes = await request(app)
    .put("/api/user-preferences/teacher_sla_policies")
    .set("Authorization", authorizationHeader(token))
    .send({
      preferences: {
        ...validTeacherSlaPolicies,
        marketing: true,
      },
    });
  expect(unknownKeyRes.status).toBe(400);
}

async function rejectMalformedSlaPoliciesAndNonTeacherAccess() {
  cleanTeacherSlaPoliciesTables();
  const teacher = createTeacherSlaUser(
    "teacher",
    "teacher-sla-invalid@test.edu",
    "Invalid SLA Teacher",
  );
  const admin = createTeacherSlaUser("admin", "teacher-sla-admin@test.edu", "SLA Admin");

  await expectBadSlaPriorityRejected(teacher.token);
  await expectEmptySlaPolicyNameRejected(teacher.token);
  await expectUnknownSlaPolicyKeysRejected(teacher.token);

  const adminRes = await fetchTeacherSlaPolicies(admin.token);
  expect(adminRes.status).toBe(403);
}

function readProjectFile(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

function verifyTeacherSlaPageWires() {
  const page = readProjectFile("apps/web/src/pages/teacher/Messages/SlaPolicies/index.tsx");
  const hook = readProjectFile("apps/web/src/hooks/teacher/useTeacherSlaPolicies.ts");

  expect(page).toContain("useTeacherSlaPolicies");
  expect(page).toContain("useUpdateTeacherSlaPolicies");
  expect(page).toContain("ConfirmModal");
  expect(page).toContain("uuidv4()");
  expect(page).not.toContain("Date.now()");
  expect(page).not.toContain("useUserPreferences");
  expect(page).not.toContain("useSaveUserPreferences");
  expect(hook).toContain("/user-preferences/teacher_sla_policies");
  expect(hook).toContain("TEACHER_SLA_POLICIES_QUERY_KEY");
}

afterEach(cleanTeacherSlaPoliciesTables);

describe("teacher SLA policy preference wires", () => {
  it(
    "persists teacher SLA policies with defaults and per-user isolation",
    persistSlaPoliciesWithIsolation,
  );
  it(
    "rejects malformed SLA policy payloads and non-teacher access",
    rejectMalformedSlaPoliciesAndNonTeacherAccess,
  );
  it(
    "keeps the Teacher SLA page wired to typed hooks, UUID ids, and ConfirmModal",
    verifyTeacherSlaPageWires,
  );
});
