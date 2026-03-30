/**
 * Student Portal API Audit
 * Tests ALL student API endpoints with a real student auth token.
 * Run: cd c:\Users\Gymix\Desktop\growyourneed && npx tsx tests/student-api-audit.ts
 */

const BASE = "http://localhost:5000/api";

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

async function login(): Promise<string> {
  const res = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "student@school.edu",
      password: "student123",
    }),
  });
  const json = (await res.json()) as LoginResponse;
  if (!json.token) throw new Error(`Login failed: ${JSON.stringify(json)}`);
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

    // Courses
    ["GET", "/student/courses"],

    // Assignments
    ["GET", "/student/assignments"],

    // Grades
    ["GET", "/student/grades"],

    // Attendance
    ["GET", "/student/attendance"],

    // Schedule / Timetable
    ["GET", "/student/schedule"],

    // Exams
    ["GET", "/student/exams"],
    ["GET", "/student/exams/results"],

    // Messages
    ["GET", "/student/messages"],

    // Announcements
    ["GET", "/student/announcements"],

    // Library (uses shared admin routes)
    ["GET", "/library/books?school_id=school_1"],
    ["GET", "/library/transactions?school_id=school_1"],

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

    // Transcript Requests
    ["GET", "/student/transcript-requests"],

    // Virtual Sessions
    ["GET", "/student/virtual-sessions"],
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

  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error("Fatal:", e);
  process.exit(1);
});
