import {
  chromium,
  type Browser,
  type BrowserContext,
  type ConsoleMessage,
  type Page,
  type Request as PlaywrightRequest,
  type Response as PlaywrightResponse,
} from "playwright";
import { adminHeaderButtonsConfig } from "../src/App";
import {
  adminPageToPathMap,
  type AdminPageLabel,
} from "../src/lib/admin-module-navigation";
import { footerAppIds, footerAppTabIds } from "../src/types/footer-apps";
import { getDemoAuthFixture, getDemoLoginCredentials } from "./demo-auth-fixture";

const BASE_URL = process.env.AUDIT_BASE_URL || "http://localhost:5000";
const BASE_ORIGIN = new URL(BASE_URL).origin;
const PLAYWRIGHT_HEADLESS = process.env.PLAYWRIGHT_HEADLESS !== "0";
const ADMIN_DEMO = getDemoAuthFixture("admin");

interface AdminRouteConfig {
  route: string;
  section: string;
  key: string;
}

interface AdminAuditUser {
  id?: string;
  email?: string;
  name?: string;
  role?: string;
  school_id?: string | null;
  is_super_admin?: boolean | number | null;
}

interface AdminLoginResponse {
  token?: string;
  refreshToken?: string;
  user?: AdminAuditUser;
  data?: {
    token?: string;
    refreshToken?: string;
    user?: AdminAuditUser;
  };
}

interface AdminAuditSession {
  token: string;
  refreshToken: string | null;
  user: AdminAuditUser | null;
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

const adminApiEndpoints = [
  "/api/settings/appearance",
  "/api/notifications",
  "/api/modules",
  ...footerAppIds.flatMap((appId) => [
    `/api/admin/apps/${appId}`,
    `/api/admin/apps/${appId}/preferences`,
  ]),
];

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

function isSuperAdmin(user: AdminAuditUser | null) {
  return user?.is_super_admin === true || user?.is_super_admin === 1;
}

function createSessionFromLoginResponse(
  response: AdminLoginResponse,
): AdminAuditSession {
  const token = response.token ?? response.data?.token;
  const refreshToken = response.refreshToken ?? response.data?.refreshToken ?? null;
  const user = response.user ?? response.data?.user ?? null;

  if (!token || !user) {
    throw new Error("Admin login did not return a complete auth session");
  }

  if (user.role !== ADMIN_DEMO.role) {
    throw new Error(
      `Admin login returned role ${user.role ?? "unknown"} instead of ${
        ADMIN_DEMO.role
      }`,
    );
  }

  return {
    token,
    refreshToken,
    user,
  };
}

function createAdminShellRoutes(session: AdminAuditSession): AdminRouteConfig[] {
  return (Object.entries(adminHeaderButtonsConfig) as Array<
    [AdminPageLabel, (typeof adminHeaderButtonsConfig)[AdminPageLabel]]
  >).flatMap(([section, buttons]) => {
    if (section === "SaaS Admin" && !isSuperAdmin(session.user)) {
      return [];
    }

    return buttons.map((button) => ({
      route: `/${adminPageToPathMap[section]}/${button.key}`,
      section,
      key: button.key,
    }));
  });
}

function createAdminFooterAppRoutes(): AdminRouteConfig[] {
  return footerAppIds.flatMap((appId) =>
    footerAppTabIds[appId].map((tabId) => ({
      route: `/admin/apps/${appId}/${tabId}`,
      section: "Footer Apps",
      key: `${appId}-${tabId}`,
    })),
  );
}

async function seedAdminSession(
  context: BrowserContext,
  page: Page,
): Promise<AdminAuditSession> {
  const response = await page.request.post(`${BASE_URL}/api/auth/login`, {
    data: getDemoLoginCredentials("admin"),
  });

  if (!response.ok()) {
    throw new Error(`Admin login failed with status ${response.status()}`);
  }

  const session = createSessionFromLoginResponse(
    (await response.json()) as AdminLoginResponse,
  );

  await context.addInitScript((authSession: AdminAuditSession) => {
    localStorage.setItem("auth_token", authSession.token);
    if (authSession.refreshToken) {
      localStorage.setItem("refresh_token", authSession.refreshToken);
    }
    if (authSession.user) {
      localStorage.setItem("user", JSON.stringify(authSession.user));
    }
  }, session);

  await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
  await page.evaluate((authSession: AdminAuditSession) => {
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
  routeConfig: AdminRouteConfig,
): Promise<RouteAuditResult> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const page = await context.newPage();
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
        pageErrors.push("Route rendered an error boundary");
      }

      const hasNotFound = await page
        .locator("text=/Page not found|Page Not Found/")
        .first()
        .isVisible()
        .catch(() => false);
      if (hasNotFound) {
        pageErrors.push("Route rendered a not-found state");
      }

      const bodyText = await page.textContent("body");
      if (!bodyText || bodyText.trim().length < 50) {
        pageErrors.push("Route rendered blank or minimal content");
      }
    } catch (routeError) {
      error =
        routeError instanceof Error
          ? routeError.message
          : "Admin route audit failed unexpectedly";
    } finally {
      page.removeListener("console", consoleHandler);
      page.removeListener("pageerror", pageErrorHandler);
      page.removeListener("response", responseHandler);
      page.removeListener("requestfailed", requestFailedHandler);
      await page.close().catch((closeError: unknown) => {
        const message =
          closeError instanceof Error ? closeError.message : String(closeError);
        console.warn(`Failed to close admin audit page: ${message}`);
      });
    }

    const issues = [
      ...(error ? [error] : []),
      ...apiFailures,
      ...requestFailures,
      ...pageErrors,
      ...consoleErrors,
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
      consoleErrors,
      pageErrors,
      apiFailures,
      requestFailures,
    };
  }

  return {
    route: routeConfig.route,
    section: routeConfig.section,
    status: "fail",
    error: "Admin route audit did not produce a result",
    consoleErrors: [],
    pageErrors: [],
    apiFailures: [],
    requestFailures: [],
  };
}

async function auditApiEndpoint(
  page: Page,
  session: AdminAuditSession,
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

async function runAdminAudit(browser: Browser) {
  const context = await browser.newContext({
    viewport: { width: 1600, height: 1000 },
  });
  const page = await context.newPage();
  const session = await seedAdminSession(context, page);
  const adminRoutes = [
    ...createAdminShellRoutes(session),
    ...createAdminFooterAppRoutes(),
  ];
  const results: RouteAuditResult[] = [];

  console.log(`Routes: ${adminRoutes.length}`);
  console.log(`API direct checks: ${adminApiEndpoints.length}\n`);

  for (const routeConfig of adminRoutes) {
    const result = await auditRoute(context, routeConfig);
    results.push(result);
    printResult(result);
  }

  console.log("\n============================================================");
  console.log("                  ADMIN API DIRECT CHECKS");
  console.log("============================================================");

  for (const endpoint of adminApiEndpoints) {
    const result = await auditApiEndpoint(page, session, endpoint);
    results.push(result);
    printResult(result);
  }

  await context.close();
  return results;
}

async function main() {
  const browser = await chromium.launch({ headless: PLAYWRIGHT_HEADLESS });

  try {
    console.log("============================================================");
    console.log("                 ADMIN BROWSER ROUTE AUDIT");
    console.log("============================================================");

    const results = await runAdminAudit(browser);
    const failures = results.filter((result) => result.status === "fail");

    console.log("\n============================================================");
    console.log("                     ADMIN AUDIT SUMMARY");
    console.log("============================================================");
    console.log(`Total:  ${results.length}`);
    console.log(`Pass:   ${results.length - failures.length}`);
    console.log(`Fail:   ${failures.length}`);

    if (failures.length > 0) {
      console.log("\nFAILED ADMIN ROUTES OR ENDPOINTS:");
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
    error instanceof Error ? error.message : "Admin browser audit failed",
  );
  process.exit(1);
});
