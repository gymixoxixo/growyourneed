/**
 * Teacher Portal API Deep Audit
 * Tests teacher role read API endpoints with a real teacher auth token.
 */
import axios from "axios";
import { footerAppIds } from "../shared/footer-apps";
import { getDemoAuthFixture, getDemoLoginCredentials } from "./demo-auth-fixture";

const BASE = process.env.AUDIT_BASE_URL || "http://localhost:5000";
const TEACHER_DEMO = getDemoAuthFixture("teacher");
const SEPARATOR = "=".repeat(67);
const SUBSEPARATOR = "-".repeat(67);
const REQUEST_DELAY_MS = 150;

interface TestResult {
  endpoint: string;
  status: number | string;
  pass: boolean;
  error?: string;
}

interface TeacherLoginResponse {
  token: string;
  user: {
    name: string;
    role: string;
  };
}

interface AuditErrorDetails {
  status: number | "NETWORK";
  message: string;
}

const teacherFooterAppReadEndpoints = footerAppIds.flatMap((appId): string[] => [
  `GET /api/teacher/apps/${appId}`,
  `GET /api/teacher/apps/${appId}/preferences`,
]);

const teacherShellReadEndpoints = [
  "GET /api/settings/appearance",
  "GET /api/notifications",
  "GET /api/user-preferences/teacher_preferences",
  "GET /api/user-preferences/teacher_notifications",
];

const teacherCoreReadEndpoints = [
  "GET /api/teacher/classes",
  "GET /api/teacher/classes/my",
  "GET /api/teacher/students",
  "GET /api/teacher/schedule",
  "GET /api/teacher/schedule/week",
  "GET /api/teacher/attendance",
  "GET /api/teacher/attendance/my-classes",
  "GET /api/teacher/assignments",
  "GET /api/teacher/grades",
  "GET /api/teacher/exams",
  "GET /api/teacher/messages",
  "GET /api/teacher/messages/inbox",
  "GET /api/teacher/messages/sent",
  "GET /api/teacher/announcements",
  "GET /api/teacher/behavior",
  "GET /api/teacher/behavior/stats",
  "GET /api/teacher/behavior/praise",
  "GET /api/teacher/lessons",
  "GET /api/teacher/meetings",
  "GET /api/teacher/meetings/upcoming",
  "GET /api/teacher/meetings/office-hours",
];

const teacherReportsReadEndpoints = [
  "GET /api/teacher/reports/class-analytics",
  "GET /api/teacher/reports/student-progress",
  "GET /api/teacher/reports/stats",
  "GET /api/teacher/reports/at-risk",
  "GET /api/teacher/reports/grade-distribution",
  "GET /api/teacher/reports/attendance-trend",
];

const teacherPreferenceReadEndpoints = [
  "GET /api/teacher/profile",
  "GET /api/user-preferences/teacher_ai_preferences",
  "GET /api/user-preferences/teacher_comment_bank",
  "GET /api/user-preferences/teacher_email_templates",
  "GET /api/user-preferences/teacher_legal_templates",
  "GET /api/user-preferences/teacher_message_defaults",
  "GET /api/user-preferences/teacher_message_notifications",
  "GET /api/user-preferences/teacher_messages_appearance",
  "GET /api/user-preferences/teacher_sla_policies",
];

const teacherToolReadEndpoints = [
  "GET /api/teacher/help/categories",
  "GET /api/teacher/help/articles",
  "GET /api/support/tickets",
  "GET /api/teacher/standards-gradebook/standards",
  "GET /api/teacher/ai-lesson-plans",
  "GET /api/teacher/ai-quiz-gen",
  "GET /api/teacher/rubrics",
  "GET /api/teacher/ptc/slots",
  "GET /api/teacher/ptc/bookings",
  "GET /api/teacher/portfolios",
  "GET /api/teacher/polls",
  "GET /api/teacher/seating",
  "GET /api/teacher/blueprints",
  "GET /api/teacher/integrity",
];

function writeLine(message = "") {
  process.stdout.write(`${message}\n`);
}

function writeErrorLine(message = "") {
  process.stderr.write(`${message}\n`);
}

function getAuditErrorDetails(error: unknown): AuditErrorDetails {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return {
      status: error.response?.status ?? "NETWORK",
      message: error.response?.data?.message ?? error.message ?? "Unknown error",
    };
  }

  if (error instanceof Error) {
    return { status: "NETWORK", message: error.message };
  }

  return { status: "NETWORK", message: "Unknown error" };
}

function writeHeader() {
  writeLine(SEPARATOR);
  writeLine("        TEACHER PORTAL API DEEP AUDIT");
  writeLine(SEPARATOR);
  writeLine();
}

async function loginTeacher(): Promise<string> {
  try {
    const loginRes = await axios.post<TeacherLoginResponse>(
      `${BASE}/api/auth/login`,
      getDemoLoginCredentials("teacher"),
    );
    const { token, user } = loginRes.data;
    writeLine(`PASS Logged in as: ${user.name} (role: ${user.role})`);
    writeLine();

    if (user.role !== TEACHER_DEMO.role) {
      writeErrorLine(`FAIL CRITICAL: Login returned wrong role: ${user.role}`);
      process.exit(1);
    }

    return token;
  } catch (error: unknown) {
    const details = getAuditErrorDetails(error);
    writeErrorLine(`FAIL Login failed: ${details.status} ${details.message}`);
    process.exit(1);
  }
}

function buildTeacherAuditEndpoints(): string[] {
  return [
    ...teacherShellReadEndpoints,
    ...teacherCoreReadEndpoints,
    ...teacherReportsReadEndpoints,
    ...teacherPreferenceReadEndpoints,
    ...teacherToolReadEndpoints,
    ...teacherFooterAppReadEndpoints,
  ];
}

function parseEndpointPath(endpoint: string): string {
  const [method, path] = endpoint.split(" ");
  if (method !== "GET" || !path) {
    throw new Error(`Unsupported audit endpoint: ${endpoint}`);
  }

  return path;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function auditEndpoint(endpoint: string, token: string): Promise<TestResult> {
  try {
    await delay(REQUEST_DELAY_MS);
    const resp = await axios.get(`${BASE}${parseEndpointPath(endpoint)}`, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 10000,
    });

    return {
      endpoint,
      status: resp.status,
      pass: resp.status >= 200 && resp.status < 300,
    };
  } catch (error: unknown) {
    const details = getAuditErrorDetails(error);
    return {
      endpoint,
      status: details.status,
      pass: false,
      error: details.message,
    };
  }
}

function writeResult(result: TestResult) {
  const statusLabel = result.pass ? "PASS" : "FAIL";
  const extra = result.error ? ` -> ${result.error}` : "";
  writeLine(`${statusLabel} ${result.status} ${result.endpoint}${extra}`);
}

async function auditEndpoints(endpoints: string[], token: string): Promise<TestResult[]> {
  const results: TestResult[] = [];

  for (const endpoint of endpoints) {
    const result = await auditEndpoint(endpoint, token);
    writeResult(result);
    results.push(result);
  }

  return results;
}

function writeSummary(results: TestResult[]) {
  const passed = results.filter((result) => result.pass);
  const failed = results.filter((result) => !result.pass);

  writeLine();
  writeLine(SEPARATOR);
  writeLine("                    API AUDIT SUMMARY");
  writeLine(SEPARATOR);
  writeLine();
  writeLine(`Total:  ${results.length}`);
  writeLine(`Pass:   ${passed.length}`);
  writeLine(`Fail:   ${failed.length}`);
  writeLine(`Rate:   ${((passed.length / results.length) * 100).toFixed(1)}%`);
  writeLine();

  if (failed.length === 0) {
    return;
  }

  writeLine("FAILED ENDPOINTS:");
  writeLine(SUBSEPARATOR);
  for (const failure of failed) {
    writeLine(`  ${failure.status} ${failure.endpoint} -> ${failure.error}`);
  }
}

async function main() {
  writeHeader();
  const token = await loginTeacher();
  const results = await auditEndpoints(buildTeacherAuditEndpoints(), token);
  writeSummary(results);
}

main();
