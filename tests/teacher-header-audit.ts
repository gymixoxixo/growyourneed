/**
 * Teacher Header Buttons & Content Deep Audit
 * Tests all 55+ header button routes across 18 sidebar sections
 * Verifies: route renders, no console errors, API calls succeed
 */

import {
  type Browser,
  type BrowserContext,
  type ConsoleMessage,
  chromium,
  type Page,
  type Request as PlaywrightRequest,
  type Response as PlaywrightResponse,
} from "playwright";
import { footerAppIds, footerAppTabIds } from "../apps/web/src/types/footer-apps";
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

interface RoutePageHandlers {
  consoleHandler: (msg: ConsoleMessage) => void;
  requestHandler: (request: PlaywrightRequest) => void;
  responseHandler: (response: PlaywrightResponse) => void;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getStringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

function readTeacherAuditUser(value: unknown): TeacherAuditUser | null {
  if (!isRecord(value)) return null;

  const user: TeacherAuditUser = {};
  const id = getStringValue(value.id);
  const email = getStringValue(value.email);
  const name = getStringValue(value.name);
  const role = getStringValue(value.role);

  if (id) user.id = id;
  if (email) user.email = email;
  if (name) user.name = name;
  if (role) user.role = role;

  return Object.keys(user).length > 0 ? user : null;
}

function readTeacherAuditSession(payload: unknown): TeacherAuditSession | null {
  if (!isRecord(payload)) return null;

  const nested = isRecord(payload.data) ? payload.data : undefined;
  const token = getStringValue(payload.token) ?? getStringValue(nested?.token);
  if (!token) return null;

  return {
    token,
    refreshToken:
      getStringValue(payload.refreshToken) ?? getStringValue(nested?.refreshToken) ?? null,
    user: readTeacherAuditUser(payload.user) ?? readTeacherAuditUser(nested?.user),
  };
}

function auditLog(...parts: readonly unknown[]): void {
  writeAuditMessage(process.stdout, parts);
}

function auditError(...parts: readonly unknown[]): void {
  writeAuditMessage(process.stderr, parts);
}

function auditWarn(...parts: readonly unknown[]): void {
  writeAuditMessage(process.stderr, parts);
}

function writeAuditMessage(
  stream: { write: (message: string) => boolean },
  parts: readonly unknown[],
): void {
  stream.write(`${parts.map(formatAuditPart).join(" ")}\n`);
}

function formatAuditPart(part: unknown): string {
  if (typeof part === "string") return part;
  if (part instanceof Error) return part.stack ?? part.message;

  try {
    return JSON.stringify(part) ?? String(part);
  } catch {
    return String(part);
  }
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
  private baseUrl = AUDIT_BASE_URL;

  async init(): Promise<void> {
    this.browser = await chromium.launch({ headless: PLAYWRIGHT_HEADLESS });
    this.context = await this.browser.newContext({
      viewport: { width: 1920, height: 1080 },
    });
    this.page = await this.context.newPage();
  }

  async login(): Promise<boolean> {
    const page = this.page;
    const context = this.context;
    if (!(page && context)) return false;

    auditLog("Logging in as teacher...");

    const session = await this.requestTeacherSession(page);
    if (!session) return false;

    this.authToken = session.token;

    await this.installAuthSession(context, page, session);
    if (!(await this.openTeacherDashboard(page))) return false;

    auditLog("Logged in as teacher successfully");
    return this.verifyStoredTeacherRole(page);
  }

  private async requestTeacherSession(page: Page): Promise<TeacherAuditSession | null> {
    const response = await page.request.post(`${this.baseUrl}/api/auth/login`, {
      data: getDemoLoginCredentials("teacher"),
    });

    if (!response.ok()) {
      auditError("API Login failed:", response.status());
      return null;
    }

    const session = readTeacherAuditSession(await response.json());
    if (!session) {
      auditError("No token received from login");
      return null;
    }

    return session;
  }

  private async installAuthSession(
    context: BrowserContext,
    page: Page,
    session: TeacherAuditSession,
  ): Promise<void> {
    await context.addInitScript((session: TeacherAuditSession) => {
      localStorage.setItem("auth_token", session.token);
      if (session.refreshToken) {
        localStorage.setItem("refresh_token", session.refreshToken);
      }
      if (session.user) {
        localStorage.setItem("user", JSON.stringify(session.user));
      }
    }, session);

    await page.goto(this.baseUrl);
    await page.evaluate((session: TeacherAuditSession) => {
      localStorage.setItem("auth_token", session.token);
      if (session.refreshToken) {
        localStorage.setItem("refresh_token", session.refreshToken);
      }
      if (session.user) {
        localStorage.setItem("user", JSON.stringify(session.user));
      }
    }, session);
  }

  private async openTeacherDashboard(page: Page): Promise<boolean> {
    await page.goto(`${this.baseUrl}/t/today`);
    await page.waitForTimeout(2000);

    const url = page.url();
    if (url.includes("/login") || url.includes("/auth")) {
      auditError("Redirected to login - auth failed");
      return false;
    }

    return true;
  }

  private async verifyStoredTeacherRole(page: Page): Promise<boolean> {
    const storedRole = await page.evaluate(() => {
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
      auditError("Teacher session role mismatch:", storedRole);
      return false;
    }

    return true;
  }
  async testRoute(section: string, button: { key: string; path: string }): Promise<RouteResult> {
    if (!this.context) {
      throw new Error("Page not initialized");
    }

    const routePage = await this.context.newPage();
    const result = this.createRouteResult(section, button.path);
    const handlers = this.attachRouteObservers(routePage, result);

    auditLog(`\nTesting: ${section} -> ${button.key} (${button.path})`);

    try {
      await this.navigateAndAssessRoute(routePage, button.path, result);
    } catch (error) {
      result.status = "fail";
      result.consoleErrors.push(`Navigation error: ${String(error)}`);
    }

    await this.closeRoutePage(routePage, handlers);
    this.logRouteResult(result);
    this.results.push(result);
    return result;
  }

  private createRouteResult(section: string, route: string): RouteResult {
    return {
      route,
      section,
      status: "pass",
      consoleErrors: [],
      networkErrors: [],
      apiCalls: [],
    };
  }

  private attachRouteObservers(routePage: Page, result: RouteResult): RoutePageHandlers {
    const consoleHandler = (msg: ConsoleMessage) => {
      if (msg.type() === "error") result.consoleErrors.push(msg.text());
    };
    const requestHandler = (request: PlaywrightRequest) => {
      if (request.url().includes("/api/")) {
        auditLog(`   API: ${request.method()} ${request.url()}`);
      }
    };
    const responseHandler = (response: PlaywrightResponse) => {
      this.recordRouteApiResponse(response, result);
    };

    routePage.on("console", consoleHandler);
    routePage.on("request", requestHandler);
    routePage.on("response", responseHandler);

    return { consoleHandler, requestHandler, responseHandler };
  }

  private recordRouteApiResponse(response: PlaywrightResponse, result: RouteResult): void {
    if (!response.url().includes("/api/")) return;

    result.apiCalls.push({
      url: response.url(),
      status: response.status(),
      ok: response.ok(),
    });

    if (!response.ok()) {
      result.networkErrors.push(`${response.status()} ${response.url()}`);
    }
  }

  private async navigateAndAssessRoute(
    routePage: Page,
    path: string,
    result: RouteResult,
  ): Promise<void> {
    await routePage.goto(`${this.baseUrl}${path}`, {
      waitUntil: "networkidle",
      timeout: 15000,
    });
    await routePage.waitForTimeout(1500);

    await this.checkRoutePageContent(routePage, result);
    this.updateRouteStatusFromFailures(result);
  }

  private async checkRoutePageContent(routePage: Page, result: RouteResult): Promise<void> {
    const errorBoundary = await routePage.$("text=Something went wrong");
    if (errorBoundary) result.consoleErrors.push("React Error Boundary triggered");

    const notFound = await routePage.$("text=Page not found");
    if (notFound) result.consoleErrors.push("404 - Page not found");

    const bodyText = await routePage.textContent("body");
    if (!bodyText || bodyText.trim().length < 50) {
      result.consoleErrors.push("Page appears blank or has minimal content");
    }
  }

  private updateRouteStatusFromFailures(result: RouteResult): void {
    if (result.apiCalls.some((apiCall) => !apiCall.ok) || result.consoleErrors.length > 0) {
      result.status = "fail";
    }
  }

  private async closeRoutePage(routePage: Page, handlers: RoutePageHandlers): Promise<void> {
    routePage.off("console", handlers.consoleHandler);
    routePage.off("request", handlers.requestHandler);
    routePage.off("response", handlers.responseHandler);

    await routePage.close().catch((error: unknown) => {
      auditWarn(
        `Failed to close teacher audit page: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    });
  }

  private logRouteResult(result: RouteResult): void {
    if (result.status === "pass") {
      auditLog("   PASS");
      return;
    }

    auditLog("   FAIL");
    if (result.consoleErrors.length > 0) {
      auditLog(`   Console errors: ${result.consoleErrors.join(", ")}`);
    }
    if (result.networkErrors.length > 0) {
      auditLog(`   Network errors: ${result.networkErrors.join(", ")}`);
    }
  }

  async testApiEndpoints(): Promise<void> {
    if (!this.page) {
      throw new Error("Page not initialized");
    }

    auditLog("\n\nðŸ”Œ Testing Teacher API Endpoints directly...\n");

    for (const endpoint of teacherApiEndpoints) {
      auditLog(`   Testing: GET ${endpoint}`);

      try {
        const response = await this.page.request.get(`${this.baseUrl}${endpoint}`, {
          headers: {
            Authorization: `Bearer ${this.authToken}`,
          },
        });

        const status = response.status();
        const ok = response.ok();

        if (ok) {
          auditLog(`   âœ… ${status} OK`);
        } else {
          const body = await response.text();
          auditLog(`   âŒ ${status} FAIL - ${body.substring(0, 200)}`);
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
        auditLog(`   âŒ ERROR - ${error}`);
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
    auditLog(
      "â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•",
    );
    auditLog("   TEACHER HEADER BUTTONS & CONTENT DEEP AUDIT");
    auditLog(
      "â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•\n",
    );

    // Count total routes
    let totalRoutes = 0;
    for (const section of Object.values(teacherSections)) {
      totalRoutes += section.headerButtons.length;
    }
    auditLog(`Total routes to test: ${totalRoutes}\n`);

    // Test each section
    for (const [sectionName, config] of Object.entries(teacherSections)) {
      auditLog(
        `\nâ•”â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•—`,
      );
      auditLog(`â•‘ SECTION: ${sectionName.padEnd(48)} â•‘`);
      auditLog(
        `â•šâ•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•`,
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
    auditLog(
      "\n\nâ•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•",
    );
    auditLog("                      AUDIT SUMMARY");
    auditLog(
      "â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•\n",
    );

    const passed = this.results.filter((r) => r.status === "pass");
    const failed = this.results.filter((r) => r.status === "fail");

    auditLog(`Total Tests: ${this.results.length}`);
    auditLog(`âœ… Passed: ${passed.length}`);
    auditLog(`âŒ Failed: ${failed.length}`);
    auditLog(`Pass Rate: ${((passed.length / this.results.length) * 100).toFixed(1)}%\n`);

    if (failed.length > 0) {
      auditLog("FAILED ROUTES:");
      auditLog(
        "â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€",
      );
      for (const r of failed) {
        auditLog(`\nâŒ ${r.section} â†’ ${r.route}`);
        if (r.consoleErrors.length > 0) {
          auditLog(`   Console: ${r.consoleErrors.join("; ")}`);
        }
        if (r.networkErrors.length > 0) {
          auditLog(`   Network: ${r.networkErrors.join("; ")}`);
        }
      }
    }

    // Group failures by type
    const apiFailed = failed.filter((r) => r.networkErrors.length > 0);
    const uiFailed = failed.filter(
      (r) => r.networkErrors.length === 0 && r.consoleErrors.length > 0,
    );

    if (apiFailed.length > 0) {
      auditLog("\n\nðŸ“¡ API FAILURES (need backend fixes):");
      for (const r of apiFailed) {
        auditLog(`   - ${r.route}: ${r.networkErrors.join(", ")}`);
      }
    }

    if (uiFailed.length > 0) {
      auditLog("\n\nðŸ–¥ï¸ UI FAILURES (need frontend fixes):");
      for (const r of uiFailed) {
        auditLog(`   - ${r.route}: ${r.consoleErrors.join(", ")}`);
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
      auditError("Failed to login. Aborting audit.");
      process.exit(1);
    }

    await audit.runFullAudit();
  } catch (error) {
    auditError("Audit failed with error:", error);
    process.exit(1);
  } finally {
    await audit.cleanup();
  }
}

main();
