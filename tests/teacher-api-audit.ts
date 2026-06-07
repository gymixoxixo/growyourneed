/**
 * Teacher Portal API Deep Audit
 * Tests teacher role read API endpoints with a real teacher auth token.
 */
import axios from "axios";
import { footerAppIds } from "../shared/footer-apps";
import { getDemoAuthFixture, getDemoLoginCredentials } from "./demo-auth-fixture";

const BASE = process.env.AUDIT_BASE_URL || "http://localhost:5000";
const TEACHER_DEMO = getDemoAuthFixture("teacher");

interface TestResult {
  endpoint: string;
  status: number | string;
  pass: boolean;
  error?: string;
}

const teacherFooterAppReadEndpoints = footerAppIds.flatMap(
  (appId): string[] => [
    `GET /api/teacher/apps/${appId}`,
    `GET /api/teacher/apps/${appId}/preferences`,
  ],
);

async function main() {
  console.log("═══════════════════════════════════════════════════════════");
  console.log("        TEACHER PORTAL API DEEP AUDIT");
  console.log("═══════════════════════════════════════════════════════════\n");

  // Login as teacher
  let token: string;
  try {
    const loginRes = await axios.post(
      `${BASE}/api/auth/login`,
      getDemoLoginCredentials("teacher"),
    );
    token = loginRes.data.token;
    console.log(
      `✅ Logged in as: ${loginRes.data.user.name} (role: ${loginRes.data.user.role})\n`,
    );
    if (loginRes.data.user.role !== TEACHER_DEMO.role) {
      console.error(
        "❌ CRITICAL: Login returned wrong role:",
        loginRes.data.user.role,
      );
      process.exit(1);
    }
  } catch (err: unknown) {
    const error = err as {
      response?: { status: number; data: { message?: string } };
    };
    console.error(
      "❌ Login failed:",
      error.response?.status,
      error.response?.data?.message,
    );
    process.exit(1);
  }

  const headers = { Authorization: `Bearer ${token}` };
  const results: TestResult[] = [];

  const endpoints = [
    // Teacher shell shared services
    "GET /api/settings/appearance",
    "GET /api/notifications",
    "GET /api/user-preferences/teacher_preferences",
    "GET /api/user-preferences/teacher_notifications",

    // Core teaching
    "GET /api/teacher/classes",
    "GET /api/teacher/classes/my",
    "GET /api/teacher/students",
    "GET /api/teacher/schedule",
    "GET /api/teacher/schedule/week",

    // Attendance
    "GET /api/teacher/attendance",
    "GET /api/teacher/attendance/my-classes",

    // Assignments
    "GET /api/teacher/assignments",

    // Grades
    "GET /api/teacher/grades",

    // Exams
    "GET /api/teacher/exams",

    // Messages
    "GET /api/teacher/messages",
    "GET /api/teacher/messages/inbox",
    "GET /api/teacher/messages/sent",

    // Announcements
    "GET /api/teacher/announcements",

    // Behavior
    "GET /api/teacher/behavior",
    "GET /api/teacher/behavior/stats",
    "GET /api/teacher/behavior/praise",

    // Lessons
    "GET /api/teacher/lessons",

    // Meetings
    "GET /api/teacher/meetings",
    "GET /api/teacher/meetings/upcoming",
    "GET /api/teacher/meetings/office-hours",

    // Reports
    "GET /api/teacher/reports/class-analytics",
    "GET /api/teacher/reports/student-progress",
    "GET /api/teacher/reports/stats",
    "GET /api/teacher/reports/at-risk",
    "GET /api/teacher/reports/grade-distribution",
    "GET /api/teacher/reports/attendance-trend",

    // Profile
    "GET /api/teacher/profile",

    // Teacher saved preferences
    "GET /api/user-preferences/teacher_ai_preferences",
    "GET /api/user-preferences/teacher_comment_bank",
    "GET /api/user-preferences/teacher_email_templates",
    "GET /api/user-preferences/teacher_legal_templates",
    "GET /api/user-preferences/teacher_message_defaults",
    "GET /api/user-preferences/teacher_message_notifications",
    "GET /api/user-preferences/teacher_messages_appearance",
    "GET /api/user-preferences/teacher_sla_policies",

    // Help Center
    "GET /api/teacher/help/categories",
    "GET /api/teacher/help/articles",

    // Support Tickets
    "GET /api/support/tickets",

    // Standards Gradebook
    "GET /api/teacher/standards-gradebook/standards",

    // AI Lesson Plans
    "GET /api/teacher/ai-lesson-plans",

    // AI Quiz Gen
    "GET /api/teacher/ai-quiz-gen",

    // Rubrics
    "GET /api/teacher/rubrics",

    // PTC (Parent-Teacher Conference)
    "GET /api/teacher/ptc/slots",
    "GET /api/teacher/ptc/bookings",

    // Portfolios
    "GET /api/teacher/portfolios",

    // Polls
    "GET /api/teacher/polls",

    // Seating
    "GET /api/teacher/seating",

    // Blueprints
    "GET /api/teacher/blueprints",

    // Integrity
    "GET /api/teacher/integrity",

    // Shared footer app platform for the teacher workspace
    ...teacherFooterAppReadEndpoints,
  ];

  for (const ep of endpoints) {
    const [method, path] = ep.split(" ");
    const result: TestResult = { endpoint: ep, status: 0, pass: false };

    try {
      await new Promise((resolve) => setTimeout(resolve, 150));

      const resp = await axios({
        method: method.toLowerCase() as "get",
        url: `${BASE}${path}`,
        headers,
        timeout: 10000,
      });
      result.status = resp.status;
      result.pass = resp.status >= 200 && resp.status < 300;
    } catch (err: unknown) {
      const error = err as {
        response?: { status: number; data?: { message?: string } };
        message?: string;
      };
      result.status = error.response?.status || "NETWORK";
      result.error =
        error.response?.data?.message || error.message || "Unknown error";
      result.pass = false;
    }

    const icon = result.pass ? "✅" : "❌";
    const extra = result.error ? ` → ${result.error}` : "";
    console.log(`${icon} ${result.status} ${ep}${extra}`);
    results.push(result);
  }

  // Summary
  const passed = results.filter((r) => r.pass);
  const failed = results.filter((r) => !r.pass);

  console.log("\n═══════════════════════════════════════════════════════════");
  console.log("                    API AUDIT SUMMARY");
  console.log("═══════════════════════════════════════════════════════════\n");
  console.log(`Total:  ${results.length}`);
  console.log(`✅ Pass: ${passed.length}`);
  console.log(`❌ Fail: ${failed.length}`);
  console.log(
    `Rate:   ${((passed.length / results.length) * 100).toFixed(1)}%\n`,
  );

  if (failed.length > 0) {
    console.log("FAILED ENDPOINTS:");
    console.log("────────────────────────────────────────────────────────");
    for (const f of failed) {
      console.log(`  ${f.status} ${f.endpoint} → ${f.error}`);
    }
  }
}

main();
