import { chromium } from "playwright";
import {
  USER_FACING_DEMO_ACCOUNTS,
  type DemoAuthFixture,
} from "./demo-auth-fixture";

const BASE_URL = process.env.AUDIT_BASE_URL || "http://localhost:5000";
const BASE_ORIGIN = new URL(BASE_URL).origin;
const LOGIN_URL = new URL("/login", BASE_URL).toString();
const HEALTH_URL = new URL("/api/health", BASE_URL).toString();
const PLAYWRIGHT_HEADLESS = process.env.PLAYWRIGHT_HEADLESS !== "0";

const STORAGE_KEYS = {
  token: "auth_token",
  refreshToken: "refresh_token",
  user: "user",
} as const;

const LOGIN_FORM_SELECTOR = 'form[data-auth-form="login"]';
const LOGIN_EMAIL_SELECTOR = 'input[name="email"]';
const LOGIN_PASSWORD_SELECTOR = 'input[name="password"]';
const LOGIN_SUBMIT_SELECTOR = 'button[type="submit"]';
const BOOT_FAILURE_PATTERNS = [
  /Invalid hook call/i,
  /Cannot read properties of null \(reading ['"]useContext['"]\)/i,
  /The above error occurred in the <App> component/i,
  /Bootstrap failed/i,
];

interface StoredSessionSnapshot {
  authToken: string | null;
  refreshToken: string | null;
  userRaw: string | null;
  userRole: string | null;
}

interface RoleLoginAuditResult {
  role: DemoAuthFixture["role"];
  label: string;
  email: string;
  loginUrl: string;
  expectedRoute: string;
  finalUrl: string;
  status: "pass" | "fail";
  error?: string;
  loginErrors: string[];
  storageIssues: string[];
  consoleErrors: string[];
  pageErrors: string[];
  apiFailures: string[];
  requestFailures: string[];
}

function normalizePath(path: string) {
  if (!path) return "/";
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

function normalizeUrlPath(url: string) {
  try {
    return normalizePath(new URL(url).pathname);
  } catch {
    return url;
  }
}

function formatDocumentLoadSummary(urls: string[]) {
  return urls.map((url) => normalizeUrlPath(url)).join(", ");
}

function isSameOrigin(url: string) {
  try {
    return new URL(url).origin === BASE_ORIGIN;
  } catch {
    return false;
  }
}

function isBootFailureMessage(text: string) {
  return BOOT_FAILURE_PATTERNS.some((pattern) => pattern.test(text));
}

async function assertServerReachable() {
  let response: Response;

  try {
    response = await fetch(HEALTH_URL, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
  } catch (error) {
    throw new Error(
      `Dev server is not reachable at ${BASE_URL}. Start it with "pnpm run dev" and confirm ${HEALTH_URL} returns 200 before running the role login audit.`,
      { cause: error },
    );
  }

  if (response.status !== 200) {
    throw new Error(
      `Dev server health check failed at ${HEALTH_URL} with status ${response.status}. Start the app with "pnpm run dev" and verify the backend is healthy before running the role login audit.`,
    );
  }
}

async function captureDocumentLoads<T>(
  page: import("playwright").Page,
  action: () => Promise<T>,
): Promise<{ value: T; documentLoadUrls: string[] }> {
  const documentLoadUrls: string[] = [];

  const onDomContentLoaded = () => {
    documentLoadUrls.push(page.url());
  };

  page.on("domcontentloaded", onDomContentLoaded);

  try {
    const value = await action();
    return { value, documentLoadUrls };
  } finally {
    page.removeListener("domcontentloaded", onDomContentLoaded);
  }
}

async function assertStableDuringIdle(
  page: import("playwright").Page,
  expectedPath: string,
  idleMs: number,
  allowedDocumentLoads: number,
  issues: string[],
  label: string,
) {
  const { documentLoadUrls } = await captureDocumentLoads(
    page,
    async () => {
      await page.waitForTimeout(idleMs);
    },
  );

  const matchingLoads = documentLoadUrls.filter(
    (url) => normalizeUrlPath(url) === normalizePath(expectedPath),
  );

  if (matchingLoads.length > allowedDocumentLoads) {
    issues.push(
      `${label} reloaded unexpectedly while idle on ${expectedPath}. Observed document loads: ${formatDocumentLoadSummary(documentLoadUrls)}`,
    );
  }
}

async function clearSession(
  page: import("playwright").Page,
  context: import("playwright").BrowserContext,
) {
  await context.clearCookies();
  await page.goto(LOGIN_URL, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {});
  await page.waitForTimeout(500);
}

async function readStoredSession(
  page: import("playwright").Page,
): Promise<StoredSessionSnapshot> {
  return page.evaluate((keys) => {
    const userRaw = localStorage.getItem(keys.user);
    let userRole: string | null = null;

    if (userRaw) {
      try {
        const parsed = JSON.parse(userRaw) as { role?: string };
        userRole = parsed.role ?? null;
      } catch {
        userRole = null;
      }
    }

    return {
      authToken: localStorage.getItem(keys.token),
      refreshToken: localStorage.getItem(keys.refreshToken),
      userRaw,
      userRole,
    };
  }, STORAGE_KEYS);
}

async function auditRoleLogin(
  browser: import("playwright").Browser,
  fixture: DemoAuthFixture,
): Promise<RoleLoginAuditResult> {
  const context = await browser.newContext({
    viewport: { width: 1600, height: 1000 },
  });
  const page = await context.newPage();

  const result: RoleLoginAuditResult = {
    role: fixture.role,
    label: fixture.label,
    email: fixture.email,
    loginUrl: LOGIN_URL,
    expectedRoute: fixture.expectedRoute,
    finalUrl: LOGIN_URL,
    status: "pass",
    loginErrors: [],
    storageIssues: [],
    consoleErrors: [],
    pageErrors: [],
    apiFailures: [],
    requestFailures: [],
  };

  const onConsole = (message: import("playwright").ConsoleMessage) => {
    if (message.type() === "error" || isBootFailureMessage(message.text())) {
      result.consoleErrors.push(message.text());
    }
  };
  const onPageError = (error: Error) => {
    result.pageErrors.push(error.message);
  };
  const onResponse = (response: import("playwright").Response) => {
    const url = response.url();
    if (!isSameOrigin(url) || !url.includes("/api/")) return;
    if (response.status() >= 400) {
      result.apiFailures.push(`${response.status()} ${url}`);
    }
  };
  const onRequestFailed = (request: import("playwright").Request) => {
    const url = request.url();
    if (!isSameOrigin(url)) return;
    const errorText = request.failure()?.errorText || "request failed";
    if (errorText.includes("net::ERR_ABORTED")) return;
    result.requestFailures.push(`${url} :: ${errorText}`);
  };

  try {
    await clearSession(page, context);

    page.on("console", onConsole);
    page.on("pageerror", onPageError);
    page.on("response", onResponse);
    page.on("requestfailed", onRequestFailed);

    const loginForm = page.locator(LOGIN_FORM_SELECTOR);
    await loginForm.waitFor({ state: "visible", timeout: 10000 });

    const emailInput = loginForm.locator(LOGIN_EMAIL_SELECTOR);
    await emailInput.waitFor({ state: "visible", timeout: 10000 });
    await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
    await assertStableDuringIdle(
      page,
      "/login",
      3000,
      0,
      result.storageIssues,
      "Login page",
    );

    const passwordInput = loginForm.locator(LOGIN_PASSWORD_SELECTOR);
    const submitButton = loginForm.locator(LOGIN_SUBMIT_SELECTOR);

    await emailInput.fill(fixture.email);
    await passwordInput.fill(fixture.password);

    try {
      await Promise.all([
        page.waitForURL(
          (url) =>
            normalizePath(url.pathname) ===
            normalizePath(fixture.expectedRoute),
          { timeout: 30000 },
        ),
        submitButton.click(),
      ]);
    } catch (error) {
      result.error =
        error instanceof Error
          ? error.message
          : "Login did not reach the expected route";
    }

    await page
      .waitForLoadState("networkidle", { timeout: 15000 })
      .catch(() => {});
    await page
      .waitForFunction(
        (keys) =>
          Boolean(
            localStorage.getItem(keys.token) &&
            localStorage.getItem(keys.refreshToken) &&
            localStorage.getItem(keys.user),
          ),
        STORAGE_KEYS,
        { timeout: 10000 },
      )
      .catch(() => {});
    await page.waitForTimeout(500);

    result.finalUrl = page.url();

    const finalPath = normalizePath(new URL(result.finalUrl).pathname);
    if (finalPath === normalizePath(fixture.expectedRoute)) {
      await assertStableDuringIdle(
        page,
        fixture.expectedRoute,
        3000,
        1,
        result.storageIssues,
        `${fixture.role} landing page`,
      );
      await page
        .waitForLoadState("networkidle", { timeout: 15000 })
        .catch(() => {});
      await assertStableDuringIdle(
        page,
        fixture.expectedRoute,
        2000,
        0,
        result.storageIssues,
        `${fixture.role} landing page after recovery`,
      );
    }

    const loginAlerts = await page.locator('[role="alert"]').allTextContents();
    result.loginErrors.push(
      ...loginAlerts.map((text) => text.trim()).filter(Boolean),
    );

    if (finalPath !== normalizePath(fixture.expectedRoute)) {
      result.storageIssues.push(
        `Expected route ${fixture.expectedRoute} but landed on ${finalPath}`,
      );
    }

    if (finalPath === "/login") {
      result.storageIssues.push("Application redirected back to /login");
    }

    const hasNotFound = await page
      .locator("text=Page not found")
      .first()
      .isVisible()
      .catch(() => false);
    if (hasNotFound) {
      result.storageIssues.push("Route rendered a not-found state");
    }

    const hasErrorBoundary = await page
      .locator("text=Something went wrong")
      .first()
      .isVisible()
      .catch(() => false);
    if (hasErrorBoundary) {
      result.storageIssues.push("Route rendered an error boundary");
    }

    const storedSession = await readStoredSession(page);
    if (!storedSession.authToken) {
      result.storageIssues.push("Missing localStorage auth_token");
    }
    if (!storedSession.refreshToken) {
      result.storageIssues.push("Missing localStorage refresh_token");
    }
    if (!storedSession.userRaw) {
      result.storageIssues.push("Missing localStorage user");
    }
    if (storedSession.userRole !== fixture.role) {
      result.storageIssues.push(
        `Stored user role was ${storedSession.userRole ?? "null"} instead of ${fixture.role}`,
      );
    }
  } finally {
    page.removeListener("console", onConsole);
    page.removeListener("pageerror", onPageError);
    page.removeListener("response", onResponse);
    page.removeListener("requestfailed", onRequestFailed);
    await context.close();
  }

  if (
    result.error ||
    result.loginErrors.length ||
    result.storageIssues.length ||
    result.consoleErrors.length ||
    result.pageErrors.length ||
    result.apiFailures.length ||
    result.requestFailures.length
  ) {
    result.status = "fail";
  }

  return result;
}

async function main() {
  await assertServerReachable();

  console.log(`Using audit base URL: ${BASE_URL}`);

  const browser = await chromium.launch({ headless: PLAYWRIGHT_HEADLESS });

  try {
    console.log("============================================================");
    console.log("         REAL BROWSER ROLE LOGIN AUDIT");
    console.log("============================================================");

    const results: RoleLoginAuditResult[] = [];
    for (const fixture of USER_FACING_DEMO_ACCOUNTS) {
      console.log(`\nChecking ${fixture.label} login (${fixture.role})`);
      const result = await auditRoleLogin(browser, fixture);
      results.push(result);

      if (result.status === "pass") {
        console.log(`PASS ${fixture.role} -> ${fixture.expectedRoute}`);
      } else {
        console.log(`FAIL ${fixture.role}`);
        console.log(`  Login URL: ${result.loginUrl}`);
        console.log(`  Final URL: ${result.finalUrl}`);
        console.log(`  Expected route: ${result.expectedRoute}`);
        if (result.error) {
          console.log(`  Error: ${result.error}`);
        }
        for (const item of [
          ...result.loginErrors,
          ...result.storageIssues,
          ...result.apiFailures,
          ...result.requestFailures,
          ...result.pageErrors,
          ...result.consoleErrors,
        ]) {
          console.log(`  ${item}`);
        }
      }
    }

    const failures = results.filter((result) => result.status === "fail");

    console.log("\n============================================================");
    console.log("                     AUDIT SUMMARY");
    console.log("============================================================");
    console.log(`Total: ${results.length}`);
    console.log(`Pass:  ${results.length - failures.length}`);
    console.log(`Fail:  ${failures.length}`);

    process.exit(failures.length > 0 ? 1 : 0);
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error("Role login browser audit failed:", error);
  process.exit(1);
});
