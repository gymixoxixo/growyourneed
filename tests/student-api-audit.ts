/**
 * Student Portal API Audit
 * Tests student role read API endpoints with a real student auth token.
 * Run: cd c:\Users\Gymix\Desktop\growyourneed && npx tsx tests/student-api-audit.ts
 */

import { footerAppIds } from "../shared/footer-apps";
import { getDemoAuthFixture, getDemoLoginCredentials } from "./demo-auth-fixture";

const BASE_URL = process.env.AUDIT_BASE_URL || "http://localhost:5000";
const BASE = `${BASE_URL}/api`;
const STUDENT_DEMO = getDemoAuthFixture("student");

interface LoginResponse {
  status: string;
  token: string;
  user: {
    id: string;
    email: string;
    role: string;
    school_id: string;
    name: string;
  };
}

interface TestResult {
  pass: boolean;
  status: number;
  endpoint: string;
  error?: string;
}

const footerAppReadEndpoints = footerAppIds.flatMap(
  (appId): Array<[string, string]> => [
    ["GET", `/student/apps/${appId}`],
    ["GET", `/student/apps/${appId}/preferences`],
  ],
);

async function login(): Promise<string> {
  const res = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(getDemoLoginCredentials("student")),
  });
  const json = (await res.json()) as LoginResponse;
  if (!json.token) throw new Error(`Login failed: ${JSON.stringify(json)}`);
  if (json.user.role !== STUDENT_DEMO.role) {
    throw new Error(`Login returned role ${json.user.role} instead of ${STUDENT_DEMO.role}`);
  }
  console.log(`Logged in as ${json.user.name} (role: ${json.user.role})\n`);
  return json.token;
}

async function testEndpoint(
  token: string,
  method: string,
  path: string,
): Promise<TestResult> {
  const url = `${BASE}${path}`;
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });
  const pass = res.status >= 200 && res.status < 300;
  const icon = pass ? "✅" : "❌";
  console.log(`${icon} ${res.status} ${method} ${path}`);
  let error: string | undefined;
  if (!pass) {
    try {
      const body = (await res.json()) as { message?: string };
      error = body.message || `HTTP ${res.status}`;
    } catch {
      error = `HTTP ${res.status}`;
    }
  }
  return { pass, status: res.status, endpoint: `${method} ${path}`, error };
}

async function main() {
  const token = await login();

  const endpoints: Array<[string, string]> = [
    // Profile
    ["GET", "/student/profile"],
    ["GET", "/student/profile/preferences"],

    // Student shell shared services
    ["GET", "/settings/appearance"],
    ["GET", "/notifications"],
    ["GET", "/user-preferences/student_notifications"],

    // Today
    ["GET", "/student/today"],

    // Courses
    ["GET", "/student/courses"],

    // Assignments
    ["GET", "/student/assignments"],

    // Grades
    ["GET", "/student/grades"],

    // Attendance
    ["GET", "/student/attendance"],

    // Health
    ["GET", "/student/health"],

    // Transport
    ["GET", "/student/transport"],

    // Schedule / Timetable
    ["GET", "/student/schedule"],

    // Exams
    ["GET", "/student/exams"],
    ["GET", "/student/exams/results"],

    // Messages
    ["GET", "/student/messages"],

    // Announcements
    ["GET", "/student/announcements"],

    // Library
    ["GET", "/student/library/books"],
    ["GET", "/student/library/transactions"],

    // Help Center
    ["GET", "/student/help/categories"],
    ["GET", "/student/help/articles"],

    // Support Tickets
    ["GET", "/student/support/tickets"],

    // AI Tutor
    ["GET", "/student/ai-tutor/conversations"],

    // Discussions
    ["GET", "/student/discussions"],
    ["GET", "/student/discussions/my-posts"],

    // Content
    ["GET", "/student/content"],
    ["GET", "/student/content/recent"],

    // Portfolio
    ["GET", "/student/portfolio"],

    // Standards
    ["GET", "/student/standards"],

    // Quizzes
    ["GET", "/student/quizzes"],
    ["GET", "/student/quizzes/results"],

    // Career
    ["GET", "/student/career"],

    // Goals
    ["GET", "/student/goals"],

    // Collaborate
    ["GET", "/student/collaborate/groups"],
    ["GET", "/student/collaborate/groups/available"],

    // Transcript Requests
    ["GET", "/student/transcript-requests"],

    // Virtual Sessions
    ["GET", "/student/virtual-sessions"],
    ["GET", "/student/virtual-sessions/all"],

    // Shared footer app platform for the student workspace
    ...footerAppReadEndpoints,
  ];

  const results: TestResult[] = [];
  for (const [method, path] of endpoints) {
    results.push(await testEndpoint(token, method, path));
  }

  const passed = results.filter((r) => r.pass).length;
  const failed = results.filter((r) => !r.pass).length;

  console.log("\n═══════════════════════════════════════════════════════════");
  console.log("                STUDENT API AUDIT SUMMARY");
  console.log("═══════════════════════════════════════════════════════════\n");
  console.log(`Total:  ${results.length}`);
  console.log(`✅ Pass: ${passed}`);
  console.log(`❌ Fail: ${failed}`);
  console.log(`Rate:   ${((passed / results.length) * 100).toFixed(1)}%`);

  if (failed > 0) {
    console.log("\n❌ FAILURES:");
    for (const r of results.filter((r) => !r.pass)) {
      console.log(`   ${r.endpoint} → ${r.status} ${r.error || ""}`);
    }
  }

  process.exitCode = failed > 0 ? 1 : 0;
}

main().catch((e) => {
  console.error("Fatal:", e);
  process.exitCode = 1;
});
