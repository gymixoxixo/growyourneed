import {
  chromium,
  type Browser,
  type BrowserContext,
  type ConsoleMessage,
  type Page,
  type Request as PlaywrightRequest,
  type Response as PlaywrightResponse,
} from "playwright";
import {
  parentHeaderButtonsConfig,
  parentPageToPathMap,
} from "../src/pages/parent/ParentApp";
import db from "../backend/db";
import { getDemoAuthFixture, getDemoLoginCredentials } from "./demo-auth-fixture";
import { v4 as uuidv4 } from "uuid";

const BASE_URL = process.env.AUDIT_BASE_URL || "http://localhost:5000";
const BASE_ORIGIN = new URL(BASE_URL).origin;
const PLAYWRIGHT_HEADLESS = process.env.PLAYWRIGHT_HEADLESS !== "0";
const PARENT_DEMO = getDemoAuthFixture("parent");

interface ParentRouteConfig {
  route: string;
  section: string;
  key: string;
}

interface ParentAuditUser {
  id?: string;
  email?: string;
  name?: string;
  role?: string;
  school_id?: string | null;
}

interface ParentLoginResponse {
  token?: string;
  refreshToken?: string;
  user?: ParentAuditUser;
  data?: {
    token?: string;
    refreshToken?: string;
    user?: ParentAuditUser;
  };
}

interface ParentAuditSession {
  token: string;
  refreshToken: string | null;
  user: ParentAuditUser | null;
}

interface ParentAuditChild {
  id: string;
  parentId: string;
  schoolId: string;
  email: string;
}

interface RouteAuditResult {
  route: string;
  section: string;
  status: "pass" | "fail";
  error?: string;
  consoleErrors: string[];
  pageErrors: string[];
  apiFailures: string[];
  requestFailures: string[];
}

interface ParentFlowObserver {
  consoleErrors: string[];
  pageErrors: string[];
  apiFailures: string[];
  requestFailures: string[];
  detach: () => void;
}

const parentApiEndpoints = [
  "/api/parent/children",
  "/api/parent/health",
  "/api/parent/schedule",
  "/api/parent/achievements",
  "/api/settings/appearance",
  "/api/notifications",
  "/api/user-preferences/parent_preferences",
  "/api/user-preferences/parent_notifications",
  "/api/parent/grades",
  "/api/parent/attendance",
  "/api/parent/behavior",
  "/api/parent/assignments",
  "/api/parent/exams",
  "/api/parent/exams/results",
  "/api/parent/messages",
  "/api/parent/fees",
  "/api/parent/announcements",
  "/api/parent/events",
  "/api/parent/profile",
  "/api/support/tickets",
  "/api/parent/absences",
  "/api/parent/conferences",
  "/api/parent/conferences/slots",
  "/api/parent/conferences/bookings",
  "/api/parent/forms",
  "/api/parent/forms/responses",
  "/api/parent/volunteers",
  "/api/parent/volunteers/my-signups",
  "/api/parent/transport",
  "/api/parent/transport/all-routes",
];

function createParentShellRoutes(): ParentRouteConfig[] {
  return Object.entries(parentHeaderButtonsConfig).flatMap(
    ([section, buttons]) => {
      const pagePath = parentPageToPathMap[section];
      if (!pagePath) {
        throw new Error(`Parent audit route map is missing section ${section}`);
      }

      return buttons.map((button) => ({
        route: `/p/${pagePath}/${button.key}`,
        section,
        key: button.key,
      }));
    },
  );
}

function isSameOrigin(url: string) {
  try {
    return new URL(url).origin === BASE_ORIGIN;
  } catch {
    return false;
  }
}

function isRetryableBrowserResourceIssue(message: string) {
  return (
    message.includes("Outdated Optimize Dep") ||
    message.includes("Failed to fetch dynamically imported module") ||
    message.includes("net::ERR_INSUFFICIENT_RESOURCES")
  );
}

function attachObservers(page: Page): ParentFlowObserver {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const apiFailures: string[] = [];
  const requestFailures: string[] = [];

  const consoleHandler = (message: ConsoleMessage) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  };
  const pageErrorHandler = (error: Error) => pageErrors.push(error.message);
  const responseHandler = (response: PlaywrightResponse) => {
    const url = response.url();
    if (!isSameOrigin(url) || !url.includes("/api/")) return;
    if (response.status() >= 400) {
      apiFailures.push(`${response.status()} ${url}`);
    }
  };
  const requestFailedHandler = (request: PlaywrightRequest) => {
    const url = request.url();
    if (!isSameOrigin(url)) return;
    const errorText = request.failure()?.errorText || "request failed";
    if (errorText.includes("net::ERR_ABORTED")) return;
    requestFailures.push(`${url} :: ${errorText}`);
  };

  page.on("console", consoleHandler);
  page.on("pageerror", pageErrorHandler);
  page.on("response", responseHandler);
  page.on("requestfailed", requestFailedHandler);

  return {
    consoleErrors,
    pageErrors,
    apiFailures,
    requestFailures,
    detach() {
      page.removeListener("console", consoleHandler);
      page.removeListener("pageerror", pageErrorHandler);
      page.removeListener("response", responseHandler);
      page.removeListener("requestfailed", requestFailedHandler);
    },
  };
}

function createSessionFromLoginResponse(
  response: ParentLoginResponse,
): ParentAuditSession {
  const token = response.token ?? response.data?.token;
  const refreshToken = response.refreshToken ?? response.data?.refreshToken ?? null;
  const user = response.user ?? response.data?.user ?? null;

  if (!token || !user) {
    throw new Error("Parent login did not return a complete auth session");
  }

  if (user.role !== PARENT_DEMO.role) {
    throw new Error(
      `Parent login returned role ${user.role ?? "unknown"} instead of ${
        PARENT_DEMO.role
      }`,
    );
  }

  return {
    token,
    refreshToken,
    user,
  };
}

function createParentAuditChild(session: ParentAuditSession): ParentAuditChild {
  const user = session.user;
  const parentId = user?.id;
  const parentEmail = user?.email;
  const parentName = user?.name || "Parent Audit Guardian";
  const schoolId = user?.school_id;

  if (!parentId || !parentEmail || !schoolId) {
    throw new Error(
      "Parent write-flow audit requires a school-scoped parent session",
    );
  }

  const id = uuidv4();
  const email = `parent-audit-child-${id}@student.audit`;
  db.prepare(
    `INSERT INTO students (
       id,
       name,
       email,
       grade,
       status,
       parent_name,
       parent_email,
       school_id
     ) VALUES (?, 'Parent Audit Child', ?, 'Grade 6', 'active', ?, ?, ?)`,
  ).run(id, email, parentName, parentEmail, schoolId);

  return {
    id,
    parentId,
    schoolId,
    email,
  };
}

function cleanupParentAuditChild(child: ParentAuditChild | null) {
  if (!child) return;

  db.prepare(
    `DELETE FROM parent_absence_reports
     WHERE student_id = ?
       AND parent_id = ?
       AND school_id = ?`,
  ).run(child.id, child.parentId, child.schoolId);

  db.prepare(
    `DELETE FROM students
     WHERE id = ?
       AND email = ?
       AND school_id = ?`,
  ).run(child.id, child.email, child.schoolId);
}

async function seedParentSession(
  context: BrowserContext,
  page: Page,
): Promise<ParentAuditSession> {
  const response = await page.request.post(`${BASE_URL}/api/auth/login`, {
    data: getDemoLoginCredentials("parent"),
  });

  if (!response.ok()) {
    throw new Error(`Parent login failed with status ${response.status()}`);
  }

  const session = createSessionFromLoginResponse(
    (await response.json()) as ParentLoginResponse,
  );

  await context.addInitScript((authSession: ParentAuditSession) => {
    localStorage.setItem("auth_token", authSession.token);
    if (authSession.refreshToken) {
      localStorage.setItem("refresh_token", authSession.refreshToken);
    }
    if (authSession.user) {
      localStorage.setItem("user", JSON.stringify(authSession.user));
    }
  }, session);

  await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
  await page.evaluate((authSession: ParentAuditSession) => {
    localStorage.setItem("auth_token", authSession.token);
    if (authSession.refreshToken) {
      localStorage.setItem("refresh_token", authSession.refreshToken);
    }
    if (authSession.user) {
      localStorage.setItem("user", JSON.stringify(authSession.user));
    }
  }, session);

  return session;
}

async function auditRoute(
  context: BrowserContext,
  routeConfig: ParentRouteConfig,
): Promise<RouteAuditResult> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const page = await context.newPage();
    const observers = attachObservers(page);

    let error: string | undefined;
    try {
      await page.goto(`${BASE_URL}${routeConfig.route}`, {
        waitUntil: "networkidle",
        timeout: 30000,
      });
      await page.waitForTimeout(500);

      const hasErrorBoundary = await page
        .locator("text=Something went wrong")
        .first()
        .isVisible()
        .catch(() => false);
      if (hasErrorBoundary) {
        observers.pageErrors.push("Route rendered an error boundary");
      }

      const hasNotFound = await page
        .locator("text=/Page not found|Page Not Found/")
        .first()
        .isVisible()
        .catch(() => false);
      if (hasNotFound) {
        observers.pageErrors.push("Route rendered a not-found state");
      }

      const bodyText = await page.textContent("body");
      if (!bodyText || bodyText.trim().length < 50) {
        observers.pageErrors.push("Route rendered blank or minimal content");
      }
    } catch (routeError) {
      error =
        routeError instanceof Error
          ? routeError.message
          : "Parent route audit failed unexpectedly";
    } finally {
      observers.detach();
      await page.close().catch((closeError: unknown) => {
        const message =
          closeError instanceof Error ? closeError.message : String(closeError);
        console.warn(`Failed to close parent audit page: ${message}`);
      });
    }

    const issues = [
      ...(error ? [error] : []),
      ...observers.apiFailures,
      ...observers.requestFailures,
      ...observers.pageErrors,
      ...observers.consoleErrors,
    ];

    if (
      attempt === 0 &&
      issues.some((message) => isRetryableBrowserResourceIssue(message))
    ) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      continue;
    }

    return {
      route: routeConfig.route,
      section: routeConfig.section,
      status: issues.length > 0 ? "fail" : "pass",
      error,
      consoleErrors: observers.consoleErrors,
      pageErrors: observers.pageErrors,
      apiFailures: observers.apiFailures,
      requestFailures: observers.requestFailures,
    };
  }

  return {
    route: routeConfig.route,
    section: routeConfig.section,
    status: "fail",
    error: "Parent route audit did not produce a result",
    consoleErrors: [],
    pageErrors: [],
    apiFailures: [],
    requestFailures: [],
  };
}

async function auditFlow(
  context: BrowserContext,
  name: string,
  run: (page: Page) => Promise<void>,
): Promise<RouteAuditResult> {
  const page = await context.newPage();
  const observers = attachObservers(page);
  let error: string | undefined;

  try {
    await run(page);
  } catch (flowError) {
    error =
      flowError instanceof Error
        ? flowError.message
        : "Parent browser flow failed unexpectedly";
  } finally {
    observers.detach();
    await page.close().catch((closeError: unknown) => {
      const message =
        closeError instanceof Error ? closeError.message : String(closeError);
      console.warn(`Failed to close parent flow audit page: ${message}`);
    });
  }

  const issues = [
    ...(error ? [error] : []),
    ...observers.apiFailures,
    ...observers.requestFailures,
    ...observers.pageErrors,
    ...observers.consoleErrors,
  ];

  return {
    route: `flow:${name}`,
    section: "Browser Flow",
    status: issues.length > 0 ? "fail" : "pass",
    error,
    consoleErrors: observers.consoleErrors,
    pageErrors: observers.pageErrors,
    apiFailures: observers.apiFailures,
    requestFailures: observers.requestFailures,
  };
}

async function runSupportTicketFlow(page: Page) {
  const subject = `Parent Audit Ticket ${Date.now()}`;

  await page.goto(`${BASE_URL}/p/support/submit-ticket`, {
    waitUntil: "networkidle",
  });
  await page.locator('input[placeholder="Brief description of your issue"]').fill(subject);
  await page.locator("select").nth(0).selectOption("technical");
  await page.locator("select").nth(1).selectOption("high");
  await page.locator('textarea[placeholder="Describe your issue in detail"]').fill(
    "Created by the parent browser audit to verify the real support-ticket submit and delete flow.",
  );

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/support/tickets") &&
        response.request().method() === "POST" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    page.getByRole("button", { name: "Submit Ticket" }).click(),
  ]);

  await page.getByText(subject).first().waitFor({
    state: "visible",
    timeout: 15000,
  });

  const ticketRow = page.locator("div").filter({ hasText: subject }).first();
  await ticketRow.getByRole("button", { name: new RegExp(subject) }).click();
  await page.getByRole("dialog").waitFor({ state: "visible", timeout: 10000 });

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/support/tickets/") &&
        response.request().method() === "DELETE" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    page
      .getByRole("dialog")
      .getByRole("button", { name: "Delete ticket" })
      .click(),
  ]);

  await page.getByText(subject).first().waitFor({
    state: "hidden",
    timeout: 15000,
  });
}

function futureDateForAudit(): string {
  const date = new Date();
  const offset = 45 + (Date.now() % 300);
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
}

async function runSafeArrivalFlow(page: Page, childId: string) {
  const absenceDate = futureDateForAudit();
  const absenceNote = `Parent audit absence ${Date.now()}`;

  await page.goto(`${BASE_URL}/p/safe-arrival/report`, {
    waitUntil: "networkidle",
  });
  await page.locator("#safe-arrival-child").selectOption(childId);
  await page.locator("#safe-arrival-date").fill(absenceDate);
  await page.locator("#safe-arrival-reason").selectOption("appointment");
  await page.locator("#safe-arrival-notes").fill(absenceNote);

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/parent/absences") &&
        response.request().method() === "POST" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    page.getByRole("button", { name: "Submit report" }).click(),
  ]);

  await page.goto(`${BASE_URL}/p/safe-arrival/history`, {
    waitUntil: "networkidle",
  });
  await page.getByText(absenceNote).first().waitFor({
    state: "visible",
    timeout: 15000,
  });

  const reportCard = page.locator("div").filter({ hasText: absenceNote }).first();
  await reportCard.getByRole("button", { name: "Cancel report" }).click();
  await page.getByRole("dialog").waitFor({ state: "visible", timeout: 10000 });

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/parent/absences/") &&
        response.request().method() === "DELETE" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    page
      .getByRole("dialog")
      .getByRole("button", { name: "Cancel report" })
      .click(),
  ]);

  await page.getByText(absenceNote).first().waitFor({
    state: "hidden",
    timeout: 15000,
  });
}

async function auditApiEndpoint(
  page: Page,
  session: ParentAuditSession,
  endpoint: string,
): Promise<RouteAuditResult> {
  const response = await page.request.get(`${BASE_URL}${endpoint}`, {
    headers: {
      Authorization: `Bearer ${session.token}`,
    },
  });

  if (response.ok()) {
    return {
      route: `GET ${endpoint}`,
      section: "API Direct Test",
      status: "pass",
      consoleErrors: [],
      pageErrors: [],
      apiFailures: [],
      requestFailures: [],
    };
  }

  const body = await response.text();
  return {
    route: `GET ${endpoint}`,
    section: "API Direct Test",
    status: "fail",
    error: `API returned ${response.status()}: ${body.slice(0, 200)}`,
    consoleErrors: [],
    pageErrors: [],
    apiFailures: [`${response.status()} ${endpoint}`],
    requestFailures: [],
  };
}

function printResult(result: RouteAuditResult) {
  const label = result.status === "pass" ? "PASS" : "FAIL";
  console.log(`${label} ${result.section} ${result.route}`);
  if (result.error) {
    console.log(`  ${result.error}`);
  }
  for (const issue of [
    ...result.apiFailures,
    ...result.requestFailures,
    ...result.pageErrors,
    ...result.consoleErrors,
  ]) {
    console.log(`  ${issue}`);
  }
}

async function runParentAudit(browser: Browser) {
  const context = await browser.newContext({
    viewport: { width: 1600, height: 1000 },
  });
  const page = await context.newPage();
  const session = await seedParentSession(context, page);
  const parentRoutes = createParentShellRoutes();
  const results: RouteAuditResult[] = [];

  for (const routeConfig of parentRoutes) {
    const result = await auditRoute(context, routeConfig);
    results.push(result);
    printResult(result);
  }

  console.log("\n============================================================");
  console.log("                  PARENT API DIRECT CHECKS");
  console.log("============================================================");

  for (const endpoint of parentApiEndpoints) {
    const result = await auditApiEndpoint(page, session, endpoint);
    results.push(result);
    printResult(result);
  }

  console.log("\n============================================================");
  console.log("                    PARENT WRITE FLOWS");
  console.log("============================================================");

  let auditChild: ParentAuditChild | null = null;
  let flowResults: RouteAuditResult[] = [];
  try {
    auditChild = createParentAuditChild(session);
    flowResults = [
      await auditFlow(context, "support-ticket-submit-delete", runSupportTicketFlow),
      await auditFlow(context, "safe-arrival-report-cancel", (flowPage) =>
        runSafeArrivalFlow(flowPage, auditChild.id),
      ),
    ];
  } finally {
    cleanupParentAuditChild(auditChild);
  }

  for (const result of flowResults) {
    results.push(result);
    printResult(result);
  }

  await context.close();
  return results;
}

async function main() {
  const browser = await chromium.launch({ headless: PLAYWRIGHT_HEADLESS });
  const parentRoutes = createParentShellRoutes();

  try {
    console.log("============================================================");
    console.log("                PARENT BROWSER ROUTE AUDIT");
    console.log("============================================================");
    console.log(`Routes: ${parentRoutes.length}`);
    console.log(`API direct checks: ${parentApiEndpoints.length}\n`);

    const results = await runParentAudit(browser);
    const failures = results.filter((result) => result.status === "fail");

    console.log("\n============================================================");
    console.log("                    PARENT AUDIT SUMMARY");
    console.log("============================================================");
    console.log(`Total:  ${results.length}`);
    console.log(`Pass:   ${results.length - failures.length}`);
    console.log(`Fail:   ${failures.length}`);

    if (failures.length > 0) {
      console.log("\nFAILED PARENT ROUTES OR ENDPOINTS:");
      for (const failure of failures) {
        printResult(failure);
      }
      process.exit(1);
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(
    error instanceof Error ? error.message : "Parent browser audit failed",
  );
  process.exit(1);
});
