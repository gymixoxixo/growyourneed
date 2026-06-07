/**
 * Teacher Header Buttons & Content Deep Audit
 * Tests all 55+ header button routes across 18 sidebar sections
 * Verifies: route renders, no console errors, API calls succeed
 */

import {
  Browser,
  BrowserContext,
  chromium,
  ConsoleMessage,
  Page,
  Request as PlaywrightRequest,
  Response as PlaywrightResponse,
} from "playwright";
import { footerAppIds, footerAppTabIds } from "../src/types/footer-apps";
import { getDemoAuthFixture, getDemoLoginCredentials } from "./demo-auth-fixture";

const AUDIT_BASE_URL = process.env.AUDIT_BASE_URL || "http://localhost:5000";
const PLAYWRIGHT_HEADLESS = process.env.PLAYWRIGHT_HEADLESS !== "0";
const TEACHER_DEMO = getDemoAuthFixture("teacher");

interface RouteResult {
  route: string;
  section: string;
  status: "pass" | "fail";
  consoleErrors: string[];
  networkErrors: string[];
  apiCalls: { url: string; status: number; ok: boolean }[];
  screenshot?: string;
}

interface SectionConfig {
  sidebarPath: string;
  headerButtons: { key: string; path: string }[];
}

interface TeacherAuditUser {
  id?: string;
  email?: string;
  name?: string;
  role?: string;
}

interface TeacherAuditSession {
  token: string;
  refreshToken: string | null;
  user: TeacherAuditUser | null;
}

const teacherFooterAppRoutes = footerAppIds.flatMap((appId) =>
  footerAppTabIds[appId].map((tabId) => ({
    key: `${appId}-${tabId}`,
    path: `/t/apps/${appId}/${tabId}`,
  })),
);

// Full mapping of teacher sections and their header buttons
const teacherSections: Record<string, SectionConfig> = {
  Today: {
    sidebarPath: "/t/today",
    headerButtons: [{ key: "command-center", path: "/t/today/command-center" }],
  },
  "My Classes": {
    sidebarPath: "/t/my-classes",
    headerButtons: [
      { key: "all-classes", path: "/t/my-classes/all-classes" },
      { key: "class-detail", path: "/t/my-classes/class-detail" },
      { key: "my-timetable", path: "/t/my-classes/my-timetable" },
    ],
  },
  Attendance: {
    sidebarPath: "/t/attendance",
    headerButtons: [
      { key: "take-attendance", path: "/t/attendance/take-attendance" },
      { key: "history", path: "/t/attendance/history" },
      { key: "reports", path: "/t/attendance/reports" },
    ],
  },
  Lessons: {
    sidebarPath: "/t/lessons",
    headerButtons: [
      { key: "calendar", path: "/t/lessons/calendar" },
      { key: "create-plan", path: "/t/lessons/create-plan" },
      { key: "my-plans", path: "/t/lessons/my-plans" },
      { key: "resources", path: "/t/lessons/resources" },
      { key: "curriculum", path: "/t/lessons/curriculum" },
      { key: "ai-plans", path: "/t/lessons/ai-plans" },
      { key: "blueprints", path: "/t/lessons/blueprints" },
    ],
  },
  Assignments: {
    sidebarPath: "/t/assignments",
    headerButtons: [
      { key: "all-assignments", path: "/t/assignments/all-assignments" },
      { key: "create-new", path: "/t/assignments/create-new" },
      { key: "submissions", path: "/t/assignments/submissions" },
      { key: "speed-grader", path: "/t/assignments/speed-grader" },
      { key: "rubrics", path: "/t/assignments/rubrics" },
      { key: "differentiated", path: "/t/assignments/differentiated" },
    ],
  },
  Gradebook: {
    sidebarPath: "/t/gradebook",
    headerButtons: [
      { key: "grade-entry", path: "/t/gradebook/grade-entry" },
      { key: "mastery-view", path: "/t/gradebook/mastery-view" },
      { key: "reports", path: "/t/gradebook/reports" },
      { key: "comment-bank", path: "/t/gradebook/comment-bank" },
      { key: "standards", path: "/t/gradebook/standards" },
    ],
  },
  Exams: {
    sidebarPath: "/t/exams",
    headerButtons: [
      { key: "schedule", path: "/t/exams/schedule" },
      { key: "marks-entry", path: "/t/exams/marks-entry" },
      { key: "results", path: "/t/exams/results" },
      { key: "ai-generator", path: "/t/exams/ai-generator" },
      { key: "integrity", path: "/t/exams/integrity" },
    ],
  },
  Messages: {
    sidebarPath: "/t/messages",
    headerButtons: [
      { key: "inbox", path: "/t/messages/inbox" },
      { key: "compose", path: "/t/messages/compose" },
      { key: "defaults", path: "/t/messages/defaults" },
      { key: "notifications", path: "/t/messages/notifications" },
      { key: "sla-policies", path: "/t/messages/sla-policies" },
      { key: "legal-templates", path: "/t/messages/legal-templates" },
      { key: "email-templates", path: "/t/messages/email-templates" },
      { key: "appearance", path: "/t/messages/appearance" },
    ],
  },
  Announce: {
    sidebarPath: "/t/announce",
    headerButtons: [
      { key: "feed", path: "/t/announce/feed" },
      { key: "create", path: "/t/announce/create" },
    ],
  },
  Behavior: {
    sidebarPath: "/t/behavior",
    headerButtons: [
      { key: "behavior-log", path: "/t/behavior/behavior-log" },
      { key: "add-note", path: "/t/behavior/add-note" },
      { key: "praise-board", path: "/t/behavior/praise-board" },
    ],
  },
  Meetings: {
    sidebarPath: "/t/meetings",
    headerButtons: [
      { key: "upcoming", path: "/t/meetings/upcoming" },
      { key: "schedule", path: "/t/meetings/schedule" },
      { key: "office-hours", path: "/t/meetings/office-hours" },
      { key: "ptc", path: "/t/meetings/ptc" },
    ],
  },
  Reports: {
    sidebarPath: "/t/reports",
    headerButtons: [
      { key: "class-analytics", path: "/t/reports/class-analytics" },
      { key: "student-progress", path: "/t/reports/student-progress" },
      { key: "at-risk", path: "/t/reports/at-risk" },
    ],
  },
  "Concierge AI": {
    sidebarPath: "/t/concierge-ai",
    headerButtons: [
      { key: "assistant", path: "/t/concierge-ai/assistant" },
      { key: "class-tasks", path: "/t/concierge-ai/class-tasks" },
      {
        key: "attendance-insights",
        path: "/t/concierge-ai/attendance-insights",
      },
      { key: "grading-help", path: "/t/concierge-ai/grading-help" },
      {
        key: "communication-drafts",
        path: "/t/concierge-ai/communication-drafts",
      },
      { key: "ai-settings", path: "/t/concierge-ai/ai-settings" },
    ],
  },
  Profile: {
    sidebarPath: "/t/profile",
    headerButtons: [
      { key: "my-profile", path: "/t/profile/my-profile" },
      { key: "preferences", path: "/t/profile/preferences" },
      { key: "notifications", path: "/t/profile/notifications" },
    ],
  },
  Support: {
    sidebarPath: "/t/support",
    headerButtons: [
      { key: "help-center", path: "/t/support/help-center" },
      { key: "submit-ticket", path: "/t/support/submit-ticket" },
    ],
  },
  Portfolios: {
    sidebarPath: "/t/portfolios",
    headerButtons: [
      { key: "overview", path: "/t/portfolios/overview" },
      { key: "by-student", path: "/t/portfolios/by-student" },
    ],
  },
  Polls: {
    sidebarPath: "/t/polls",
    headerButtons: [
      { key: "active", path: "/t/polls/active" },
      { key: "results", path: "/t/polls/results" },
      { key: "create", path: "/t/polls/create" },
    ],
  },
  Seating: {
    sidebarPath: "/t/seating",
    headerButtons: [
      { key: "charts", path: "/t/seating/charts" },
      { key: "builder", path: "/t/seating/builder" },
    ],
  },
  "Footer Apps": {
    sidebarPath: "/t/apps",
    headerButtons: teacherFooterAppRoutes,
  },
};

// Teacher API endpoints to test
const teacherApiEndpoints = [
  "/api/teacher/announcements",
  "/api/teacher/assignments",
  "/api/teacher/attendance",
  "/api/teacher/attendance/my-classes",
  "/api/teacher/behavior",
  "/api/teacher/classes",
  "/api/teacher/classes/my",
  "/api/teacher/exams",
  "/api/teacher/grades",
  "/api/teacher/messages",
  "/api/teacher/profile",
  "/api/teacher/reports/class-analytics",
  "/api/teacher/reports/student-progress",
  "/api/teacher/reports/at-risk",
  "/api/teacher/schedule",
  "/api/teacher/students",
  "/api/teacher/lessons",
  "/api/teacher/meetings",
  "/api/teacher/meetings/upcoming",
  "/api/teacher/meetings/office-hours",
  "/api/teacher/standards-gradebook",
  "/api/teacher/speed-grader",
  "/api/teacher/ai-lesson-plans",
  "/api/teacher/ai-quiz-gen",
  "/api/teacher/rubrics",
  "/api/teacher/differentiated",
  "/api/teacher/ptc",
  "/api/teacher/ptc/slots",
  "/api/teacher/portfolios",
  "/api/teacher/polls",
  "/api/teacher/seating",
  "/api/teacher/blueprints",
  "/api/teacher/integrity",
  ...footerAppIds.map((appId) => `/api/teacher/apps/${appId}`),
];

class TeacherAudit {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;
  private results: RouteResult[] = [];
  private authToken: string = "";
  private authSession: TeacherAuditSession | null = null;
  private baseUrl = AUDIT_BASE_URL;

  async init(): Promise<void> {
    this.browser = await chromium.launch({ headless: PLAYWRIGHT_HEADLESS });
    this.context = await this.browser.newContext({
      viewport: { width: 1920, height: 1080 },
    });
    this.page = await this.context.newPage();
  }

  async login(): Promise<boolean> {
    if (!this.page) return false;

    console.log("🔐 Logging in as teacher...");

    // First try API login to get token
    const response = await this.page.request.post(
      `${this.baseUrl}/api/auth/login`,
      {
        data: getDemoLoginCredentials("teacher"),
      },
    );

    if (!response.ok()) {
      console.error("❌ API Login failed:", response.status());
      return false;
    }

    const data = await response.json();
    this.authToken = data.token || data.data?.token;

    if (!this.authToken) {
      console.error("❌ No token received from login");
      return false;
    }

    this.authSession = {
      token: this.authToken,
      refreshToken: data.refreshToken ?? null,
      user: data.user ?? null,
    };

    await this.context?.addInitScript((session: TeacherAuditSession) => {
      localStorage.setItem("auth_token", session.token);
      if (session.refreshToken) {
        localStorage.setItem("refresh_token", session.refreshToken);
      }
      if (session.user) {
        localStorage.setItem("user", JSON.stringify(session.user));
      }
    }, this.authSession);

    // Navigate to app and seed the same session keys the real login flow writes
    await this.page.goto(this.baseUrl);
    await this.page.evaluate(
      (session: TeacherAuditSession) => {
        localStorage.setItem("auth_token", session.token);
        if (session.refreshToken) {
          localStorage.setItem("refresh_token", session.refreshToken);
        }
        if (session.user) {
          localStorage.setItem("user", JSON.stringify(session.user));
        }
      },
      this.authSession,
    );

    // Navigate to teacher dashboard
    await this.page.goto(`${this.baseUrl}/t/today`);
    await this.page.waitForTimeout(2000);

    // Verify we're logged in as teacher
    const url = this.page.url();
    if (url.includes("/login") || url.includes("/auth")) {
      console.error("❌ Redirected to login - auth failed");
      return false;
    }

    console.log("✅ Logged in as teacher successfully");
    const storedRole = await this.page.evaluate(() => {
      try {
        const storedUser = JSON.parse(localStorage.getItem("user") || "{}") as {
          role?: string;
        };
        return storedUser.role ?? null;
      } catch {
        return null;
      }
    });
    if (storedRole !== TEACHER_DEMO.role) {
      console.error("Teacher session role mismatch:", storedRole);
      return false;
    }

    return true;
  }

  async testRoute(
    section: string,
    button: { key: string; path: string },
  ): Promise<RouteResult> {
    if (!this.context) {
      throw new Error("Page not initialized");
    }

    const routePage = await this.context.newPage();

    const result: RouteResult = {
      route: button.path,
      section,
      status: "pass",
      consoleErrors: [],
      networkErrors: [],
      apiCalls: [],
    };

    console.log(`\n📍 Testing: ${section} → ${button.key} (${button.path})`);

    // Collect console errors
    const consoleHandler = (msg: ConsoleMessage) => {
      if (msg.type() === "error") {
        result.consoleErrors.push(msg.text());
      }
    };
    routePage.on("console", consoleHandler);

    // Track API calls
    const requestHandler = async (request: PlaywrightRequest) => {
      if (request.url().includes("/api/")) {
        console.log(`   📡 API: ${request.method()} ${request.url()}`);
      }
    };
    routePage.on("request", requestHandler);

    const responseHandler = async (response: PlaywrightResponse) => {
      if (response.url().includes("/api/")) {
        result.apiCalls.push({
          url: response.url(),
          status: response.status(),
          ok: response.ok(),
        });
        if (!response.ok()) {
          result.networkErrors.push(`${response.status()} ${response.url()}`);
        }
      }
    };
    routePage.on("response", responseHandler);

    try {
      // Navigate to route
      await routePage.goto(`${this.baseUrl}${button.path}`, {
        waitUntil: "networkidle",
        timeout: 15000,
      });

      // Wait for page to stabilize
      await routePage.waitForTimeout(1500);

      // Check for React error boundaries
      const errorBoundary = await routePage.$("text=Something went wrong");
      if (errorBoundary) {
        result.status = "fail";
        result.consoleErrors.push("React Error Boundary triggered");
      }

      // Check for 404 page
      const notFound = await routePage.$("text=Page not found");
      if (notFound) {
        result.status = "fail";
        result.consoleErrors.push("404 - Page not found");
      }

      // Check for blank page (no content)
      const bodyText = await routePage.textContent("body");
      if (!bodyText || bodyText.trim().length < 50) {
        result.status = "fail";
        result.consoleErrors.push("Page appears blank or has minimal content");
      }

      // Check whether API calls failed
      const failedApis = result.apiCalls.filter((a) => !a.ok);
      if (failedApis.length > 0) {
        result.status = "fail";
      }

      // Check console errors
      if (result.consoleErrors.length > 0) {
        result.status = "fail";
      }
    } catch (error) {
      result.status = "fail";
      result.consoleErrors.push(`Navigation error: ${error}`);
    }

    // Cleanup listeners
    routePage.off("console", consoleHandler);
    routePage.off("request", requestHandler);
    routePage.off("response", responseHandler);
    await routePage.close().catch((error: unknown) => {
      console.warn(
        `Failed to close teacher audit page: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    });

    // Log result
    if (result.status === "pass") {
      console.log(`   ✅ PASS`);
    } else {
      console.log(`   ❌ FAIL`);
      if (result.consoleErrors.length > 0) {
        console.log(`   Console errors: ${result.consoleErrors.join(", ")}`);
      }
      if (result.networkErrors.length > 0) {
        console.log(`   Network errors: ${result.networkErrors.join(", ")}`);
      }
    }

    this.results.push(result);
    return result;
  }

  async testApiEndpoints(): Promise<void> {
    console.log("\n\n🔌 Testing Teacher API Endpoints directly...\n");

    for (const endpoint of teacherApiEndpoints) {
      console.log(`   Testing: GET ${endpoint}`);

      try {
        const response = await this.page!.request.get(
          `${this.baseUrl}${endpoint}`,
          {
            headers: {
              Authorization: `Bearer ${this.authToken}`,
            },
          },
        );

        const status = response.status();
        const ok = response.ok();

        if (ok) {
          console.log(`   ✅ ${status} OK`);
        } else {
          const body = await response.text();
          console.log(`   ❌ ${status} FAIL - ${body.substring(0, 200)}`);
          this.results.push({
            route: endpoint,
            section: "API Direct Test",
            status: "fail",
            consoleErrors: [`API returned ${status}`],
            networkErrors: [`${status} ${endpoint}`],
            apiCalls: [{ url: endpoint, status, ok }],
          });
        }
      } catch (error) {
        console.log(`   ❌ ERROR - ${error}`);
        this.results.push({
          route: endpoint,
          section: "API Direct Test",
          status: "fail",
          consoleErrors: [`API error: ${error}`],
          networkErrors: [],
          apiCalls: [],
        });
      }
    }
  }

  async runFullAudit(): Promise<void> {
    console.log("═══════════════════════════════════════════════════════════");
    console.log("   TEACHER HEADER BUTTONS & CONTENT DEEP AUDIT");
    console.log(
      "═══════════════════════════════════════════════════════════\n",
    );

    // Count total routes
    let totalRoutes = 0;
    for (const section of Object.values(teacherSections)) {
      totalRoutes += section.headerButtons.length;
    }
    console.log(`Total routes to test: ${totalRoutes}\n`);

    // Test each section
    for (const [sectionName, config] of Object.entries(teacherSections)) {
      console.log(
        `\n╔══════════════════════════════════════════════════════════╗`,
      );
      console.log(`║ SECTION: ${sectionName.padEnd(48)} ║`);
      console.log(
        `╚══════════════════════════════════════════════════════════╝`,
      );

      for (const button of config.headerButtons) {
        await this.testRoute(sectionName, button);
      }
    }

    // Test API endpoints directly
    await this.testApiEndpoints();

    // Generate summary
    this.printSummary();
  }

  printSummary(): void {
    console.log(
      "\n\n═══════════════════════════════════════════════════════════",
    );
    console.log("                      AUDIT SUMMARY");
    console.log(
      "═══════════════════════════════════════════════════════════\n",
    );

    const passed = this.results.filter((r) => r.status === "pass");
    const failed = this.results.filter((r) => r.status === "fail");

    console.log(`Total Tests: ${this.results.length}`);
    console.log(`✅ Passed: ${passed.length}`);
    console.log(`❌ Failed: ${failed.length}`);
    console.log(
      `Pass Rate: ${((passed.length / this.results.length) * 100).toFixed(1)}%\n`,
    );

    if (failed.length > 0) {
      console.log("FAILED ROUTES:");
      console.log(
        "─────────────────────────────────────────────────────────────",
      );
      for (const r of failed) {
        console.log(`\n❌ ${r.section} → ${r.route}`);
        if (r.consoleErrors.length > 0) {
          console.log(`   Console: ${r.consoleErrors.join("; ")}`);
        }
        if (r.networkErrors.length > 0) {
          console.log(`   Network: ${r.networkErrors.join("; ")}`);
        }
      }
    }

    // Group failures by type
    const apiFailed = failed.filter((r) => r.networkErrors.length > 0);
    const uiFailed = failed.filter(
      (r) => r.networkErrors.length === 0 && r.consoleErrors.length > 0,
    );

    if (apiFailed.length > 0) {
      console.log("\n\n📡 API FAILURES (need backend fixes):");
      for (const r of apiFailed) {
        console.log(`   - ${r.route}: ${r.networkErrors.join(", ")}`);
      }
    }

    if (uiFailed.length > 0) {
      console.log("\n\n🖥️ UI FAILURES (need frontend fixes):");
      for (const r of uiFailed) {
        console.log(`   - ${r.route}: ${r.consoleErrors.join(", ")}`);
      }
    }
  }

  async cleanup(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
    }
  }

  getResults(): RouteResult[] {
    return this.results;
  }
}

// Main execution
async function main() {
  const audit = new TeacherAudit();

  try {
    await audit.init();
    const loggedIn = await audit.login();

    if (!loggedIn) {
      console.error("Failed to login. Aborting audit.");
      process.exit(1);
    }

    await audit.runFullAudit();
  } catch (error) {
    console.error("Audit failed with error:", error);
    process.exit(1);
  } finally {
    await audit.cleanup();
  }
}

main();
