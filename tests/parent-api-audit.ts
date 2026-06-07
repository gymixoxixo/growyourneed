/**
 * Parent Portal API Endpoint Audit
 * Tests parent role read API endpoints with a real parent auth token.
 */

import { getDemoLoginCredentials } from "./demo-auth-fixture";

const BASE_URL = process.env.AUDIT_BASE_URL || "http://localhost:5000";
const PARENT_DEMO = getDemoLoginCredentials("parent");

interface ApiResult {
  endpoint: string;
  method: string;
  status: number;
  ok: boolean;
  error?: string;
  responseSnippet?: string;
}

const parentEndpoints: Array<{ method: "GET"; path: string }> = [
  // Children
  { method: "GET", path: "/api/parent/children" },
  { method: "GET", path: "/api/parent/health" },
  { method: "GET", path: "/api/parent/schedule" },
  { method: "GET", path: "/api/parent/achievements" },

  // Parent shell shared services
  { method: "GET", path: "/api/settings/appearance" },
  { method: "GET", path: "/api/notifications" },
  { method: "GET", path: "/api/user-preferences/parent_preferences" },
  { method: "GET", path: "/api/user-preferences/parent_notifications" },

  // Grades
  { method: "GET", path: "/api/parent/grades" },

  // Attendance
  { method: "GET", path: "/api/parent/attendance" },

  // Behavior
  { method: "GET", path: "/api/parent/behavior" },

  // Assignments
  { method: "GET", path: "/api/parent/assignments" },

  // Exams
  { method: "GET", path: "/api/parent/exams" },
  { method: "GET", path: "/api/parent/exams/results" },

  // Messages
  { method: "GET", path: "/api/parent/messages" },

  // Fees
  { method: "GET", path: "/api/parent/fees" },

  // Announcements
  { method: "GET", path: "/api/parent/announcements" },
  { method: "GET", path: "/api/parent/events" },

  // Profile
  { method: "GET", path: "/api/parent/profile" },

  // Support
  { method: "GET", path: "/api/support/tickets" },

  // Absences (Safe Arrival)
  { method: "GET", path: "/api/parent/absences" },

  // Conferences
  { method: "GET", path: "/api/parent/conferences" },
  { method: "GET", path: "/api/parent/conferences/slots" },
  { method: "GET", path: "/api/parent/conferences/bookings" },

  // Forms
  { method: "GET", path: "/api/parent/forms" },
  { method: "GET", path: "/api/parent/forms/responses" },

  // Volunteers
  { method: "GET", path: "/api/parent/volunteers" },
  { method: "GET", path: "/api/parent/volunteers/my-signups" },

  // Transport
  { method: "GET", path: "/api/parent/transport" },
  { method: "GET", path: "/api/parent/transport/all-routes" },
];

async function login(): Promise<string> {
  const response = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(PARENT_DEMO),
  });

  if (!response.ok) {
    throw new Error(
      `Login failed: ${response.status} ${await response.text()}`,
    );
  }

  const data = await response.json();
  return data.token;
}

async function testEndpoint(
  token: string,
  method: string,
  path: string,
): Promise<ApiResult> {
  const result: ApiResult = {
    endpoint: path,
    method,
    status: 0,
    ok: false,
  };

  try {
    const response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    result.status = response.status;
    result.ok = response.ok;

    const text = await response.text();
    if (!response.ok) {
      try {
        const json = JSON.parse(text);
        result.error = json.message || text.substring(0, 300);
      } catch {
        result.error = text.substring(0, 300);
      }
    } else {
      result.responseSnippet = text.substring(0, 150);
    }
  } catch (err) {
    result.error = `Network error: ${err}`;
  }

  return result;
}

async function main() {
  console.log("═══════════════════════════════════════════════════════════");
  console.log("   PARENT PORTAL API ENDPOINT AUDIT");
  console.log("═══════════════════════════════════════════════════════════\n");

  // Login
  console.log("🔐 Logging in as parent...");
  let token: string;
  try {
    token = await login();
    console.log("✅ Login successful\n");
  } catch (err) {
    console.error("❌ Login failed:", err);
    process.exit(1);
  }

  // Test all endpoints
  const results: ApiResult[] = [];

  for (const ep of parentEndpoints) {
    // Small delay between requests to avoid rate limiting
    await new Promise((resolve) => setTimeout(resolve, 200));

    const result = await testEndpoint(token, ep.method, ep.path);
    results.push(result);

    if (result.ok) {
      console.log(`✅ ${ep.method} ${ep.path} → ${result.status}`);
    } else {
      console.log(`❌ ${ep.method} ${ep.path} → ${result.status}`);
      if (result.error) {
        console.log(`   Error: ${result.error}`);
      }
    }
  }

  // Summary
  console.log("\n═══════════════════════════════════════════════════════════");
  console.log("                      SUMMARY");
  console.log("═══════════════════════════════════════════════════════════\n");

  const passed = results.filter((r) => r.ok);
  const failed = results.filter((r) => !r.ok);

  console.log(`Total Endpoints: ${results.length}`);
  console.log(`✅ Passed: ${passed.length}`);
  console.log(`❌ Failed: ${failed.length}`);
  console.log(
    `Pass Rate: ${((passed.length / results.length) * 100).toFixed(1)}%\n`,
  );

  if (failed.length > 0) {
    console.log("FAILED ENDPOINTS:");
    console.log(
      "─────────────────────────────────────────────────────────────",
    );
    for (const r of failed) {
      console.log(`\n❌ ${r.method} ${r.endpoint} → ${r.status}`);
      if (r.error) {
        console.log(`   ${r.error}`);
      }
    }
  }
}

main();
