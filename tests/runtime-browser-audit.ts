import { chromium } from "playwright";
import { getDemoAuthFixture } from "./demo-auth-fixture";

const MODE = process.env.RUNTIME_AUDIT_MODE === "prod" ? "prod" : "dev";
const BASE_URL = process.env.AUDIT_BASE_URL || "http://localhost:5000";
const BASE_ORIGIN = new URL(BASE_URL).origin;
const LOGIN_URL = new URL("/login", BASE_URL).toString();
const HEALTH_URL = new URL("/api/health", BASE_URL).toString();
const PLAYWRIGHT_HEADLESS = process.env.PLAYWRIGHT_HEADLESS !== "0";

const LOGIN_EMAIL_SELECTOR =
  'input[name="email"][placeholder="admin@school.edu"]';
const LOGIN_PASSWORD_SELECTOR = 'input[name="password"]';
const PROD_RUNTIME_ROLES = [
  getDemoAuthFixture("admin"),
  getDemoAuthFixture("provider"),
  getDemoAuthFixture("individual"),
];

const BOOT_FAILURE_PATTERNS = [
  /Invalid hook call/i,
  /Cannot read properties of null \(reading ['"]useContext['"]\)/i,
  /The above error occurred in the <App> component/i,
  /Bootstrap failed/i,
];

interface AuditDiagnostics {
  consoleErrors: string[];
  pageErrors: string[];
  apiFailures: string[];
  requestFailures: string[];
}

interface RuntimeSnapshot {
  serviceWorkerCount: number;
  hasController: boolean;
  cacheKeys: string[];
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

async function assertServerReachable() {
  let response: Response;

  try {
    response = await fetch(HEALTH_URL, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
  } catch (error) {
    throw new Error(
      `Dev server is not reachable at ${BASE_URL}. Start it with "pnpm run dev" and confirm ${HEALTH_URL} returns 200 before running the browser audit.`,
      { cause: error },
    );
  }

  if (response.status !== 200) {
    throw new Error(
      `Dev server health check failed at ${HEALTH_URL} with status ${response.status}. Start the app with "pnpm run dev" and verify the backend is healthy before running the browser audit.`,
    );
  }
}

async function captureDiagnostics<T>(
  page: import("playwright").Page,
  action: () => Promise<T>,
): Promise<{ value: T; diagnostics: AuditDiagnostics }> {
  const diagnostics: AuditDiagnostics = {
    consoleErrors: [],
    pageErrors: [],
    apiFailures: [],
    requestFailures: [],
  };

  const onConsole = (message: import("playwright").ConsoleMessage) => {
    const text = message.text();
    if (message.type() === "error" || isBootFailureMessage(text)) {
      diagnostics.consoleErrors.push(text);
    }
  };
  const onPageError = (error: Error) => {
    diagnostics.pageErrors.push(error.message);
  };
  const onResponse = (response: import("playwright").Response) => {
    const url = response.url();
    if (!isSameOrigin(url) || !url.includes("/api/")) return;
    if (response.status() >= 400) {
      diagnostics.apiFailures.push(`${response.status()} ${url}`);
    }
  };
  const onRequestFailed = (request: import("playwright").Request) => {
    const url = request.url();
    if (!isSameOrigin(url)) return;
    const errorText = request.failure()?.errorText || "request failed";
    if (errorText.includes("net::ERR_ABORTED")) return;
    diagnostics.requestFailures.push(`${url} :: ${errorText}`);
  };

  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  page.on("response", onResponse);
  page.on("requestfailed", onRequestFailed);

  try {
    const value = await action();
    return { value, diagnostics };
  } finally {
    page.removeListener("console", onConsole);
    page.removeListener("pageerror", onPageError);
    page.removeListener("response", onResponse);
    page.removeListener("requestfailed", onRequestFailed);
  }
}

async function captureDocumentLoads<T>(
  page: import("playwright").Page,
  action: () => Promise<T>,
  idleMs = 0,
): Promise<{ value: T; documentLoadUrls: string[] }> {
  const documentLoadUrls: string[] = [];

  const onDomContentLoaded = () => {
    documentLoadUrls.push(page.url());
  };

  page.on("domcontentloaded", onDomContentLoaded);

  try {
    const value = await action();

    if (idleMs > 0) {
      await page.waitForTimeout(idleMs);
    }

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
  errors: string[],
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
    errors.push(
      `${label} unexpectedly reloaded ${matchingLoads.length} time(s) while idle on ${expectedPath}. Observed document loads: ${formatDocumentLoadSummary(documentLoadUrls)}`,
    );
  }
}

async function readRuntimeSnapshot(
  page: import("playwright").Page,
): Promise<RuntimeSnapshot> {
  return page.evaluate(async () => {
    const registrations =
      "serviceWorker" in navigator
        ? await navigator.serviceWorker.getRegistrations()
        : [];
    const cacheKeys = "caches" in window ? await caches.keys() : [];

    return {
      serviceWorkerCount: registrations.length,
      hasController:
        "serviceWorker" in navigator && Boolean(navigator.serviceWorker.controller),
      cacheKeys,
    };
  });
}

async function assertHealthyShell(
  page: import("playwright").Page,
  errors: string[],
) {
  const hasErrorBoundary = await page
    .locator("text=Something went wrong")
    .first()
    .isVisible()
    .catch(() => false);
  if (hasErrorBoundary) {
    errors.push("Route rendered an error boundary");
  }

  const hasNotFound = await page
    .locator("text=Page Not Found")
    .first()
    .isVisible()
    .catch(() => false);
  if (hasNotFound) {
    errors.push("Route rendered a not-found state");
  }
}

async function waitForRuntimeSettled(page: import("playwright").Page) {
  await page.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1000);
}

async function seedLegacyRuntimeState(page: import("playwright").Page) {
  await page.evaluate(async () => {
    if ("serviceWorker" in navigator) {
      await navigator.serviceWorker.register("/sw.js?legacy-sim=1", {
        scope: "/",
      });
      await navigator.serviceWorker.ready;
    }

    const cache = await caches.open("eduflow-v1");
    await cache.put(
      "/legacy-runtime-marker",
      new Response("legacy", {
        headers: { "Content-Type": "text/plain" },
      }),
    );
  });
}

async function waitForSingleServiceWorker(
  page: import("playwright").Page,
  errors: string[],
) {
  try {
    await page.waitForFunction(
      async () =>
        "serviceWorker" in navigator &&
        (await navigator.serviceWorker.getRegistrations()).length === 1,
      undefined,
      { timeout: 15000 },
    );
  } catch {
    errors.push("Timed out waiting for a single active service worker");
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
}

async function runDevRuntimeAudit(browser: import("playwright").Browser) {
  const context = await browser.newContext({
    viewport: { width: 1600, height: 1000 },
  });
  const page = await context.newPage();
  const errors: string[] = [];
  let initialDocumentLoadUrls: string[] = [];
  let cleanupDocumentLoadUrls: string[] = [];

  const initialLoad = await captureDiagnostics(page, async () => {
    const capture = await captureDocumentLoads(
      page,
      async () => {
        await page.goto(LOGIN_URL, {
          waitUntil: "domcontentloaded",
          timeout: 30000,
        });
        await waitForRuntimeSettled(page);
      },
      2000,
    );

    initialDocumentLoadUrls = capture.documentLoadUrls;
  });

  if (initialDocumentLoadUrls.length > 1) {
    errors.push(
      `Initial dev boot reloaded /login ${initialDocumentLoadUrls.length - 1} extra time(s). Observed document loads: ${formatDocumentLoadSummary(initialDocumentLoadUrls)}`,
    );
  }

  await assertStableDuringIdle(page, "/login", 3000, 0, errors, "Login page");
  await assertHealthyShell(page, errors);
  await seedLegacyRuntimeState(page);

  const legacySnapshot = await readRuntimeSnapshot(page);
  if (legacySnapshot.serviceWorkerCount < 1) {
    errors.push("Failed to seed a legacy service worker registration");
  }
  if (!legacySnapshot.cacheKeys.includes("eduflow-v1")) {
    errors.push("Failed to seed the legacy eduflow-v1 cache");
  }

  const cleanupLoad = await captureDiagnostics(page, async () => {
    const capture = await captureDocumentLoads(
      page,
      async () => {
        await page.goto(LOGIN_URL, {
          waitUntil: "domcontentloaded",
          timeout: 30000,
        });
        await waitForRuntimeSettled(page);
      },
      3000,
    );

    cleanupDocumentLoadUrls = capture.documentLoadUrls;
  });

  const cleanupRecoveryReloads = Math.max(0, cleanupDocumentLoadUrls.length - 1);
  if (cleanupRecoveryReloads > 1) {
    errors.push(
      `Dev runtime reloaded /login ${cleanupRecoveryReloads} extra time(s) during cleanup; expected at most 1 recovery reload. Observed document loads: ${formatDocumentLoadSummary(cleanupDocumentLoadUrls)}`,
    );
  }

  await assertStableDuringIdle(
    page,
    "/login",
    3000,
    0,
    errors,
    "Login page after cleanup",
  );

  const finalSnapshot = await readRuntimeSnapshot(page);
  await assertHealthyShell(page, errors);

  if (finalSnapshot.serviceWorkerCount !== 0) {
    errors.push(
      `Expected 0 active service workers in dev, found ${finalSnapshot.serviceWorkerCount}`,
    );
  }
  if (finalSnapshot.hasController) {
    errors.push("Dev runtime still has an active service worker controller");
  }
  if (finalSnapshot.cacheKeys.some((name) => name.startsWith("eduflow-"))) {
    errors.push(
      `Dev runtime kept EduFlow caches: ${finalSnapshot.cacheKeys.join(", ")}`,
    );
  }

  const diagnostics = {
    consoleErrors: [
      ...initialLoad.diagnostics.consoleErrors,
      ...cleanupLoad.diagnostics.consoleErrors,
    ],
    pageErrors: [
      ...initialLoad.diagnostics.pageErrors,
      ...cleanupLoad.diagnostics.pageErrors,
    ],
    apiFailures: [
      ...initialLoad.diagnostics.apiFailures,
      ...cleanupLoad.diagnostics.apiFailures,
    ],
    requestFailures: [
      ...initialLoad.diagnostics.requestFailures,
      ...cleanupLoad.diagnostics.requestFailures,
    ],
  };

  await context.close();

  return { errors, diagnostics };
}

async function loginAndReload(
  browser: import("playwright").Browser,
  fixture: (typeof PROD_RUNTIME_ROLES)[number],
) {
  const context = await browser.newContext({
    viewport: { width: 1600, height: 1000 },
  });
  const page = await context.newPage();
  const errors: string[] = [];

  const { diagnostics } = await captureDiagnostics(page, async () => {
    await clearSession(page, context);
    await waitForRuntimeSettled(page);

    const emailInput = page.locator(LOGIN_EMAIL_SELECTOR);
    await emailInput.waitFor({ state: "visible", timeout: 10000 });
    const loginForm = emailInput.locator("xpath=ancestor::form");
    const passwordInput = loginForm.locator(LOGIN_PASSWORD_SELECTOR);
    const submitButton = loginForm.locator('button[type="submit"]');

    await emailInput.fill(fixture.email);
    await passwordInput.fill(fixture.password);

    await Promise.all([
      page.waitForURL(
        (url) =>
          normalizePath(url.pathname) === normalizePath(fixture.expectedRoute),
        { timeout: 30000 },
      ),
      submitButton.click(),
    ]);

    await waitForSingleServiceWorker(page, errors);
    await waitForRuntimeSettled(page);

    await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
    await waitForRuntimeSettled(page);
  });

  const finalPath = normalizePath(new URL(page.url()).pathname);
  if (finalPath !== normalizePath(fixture.expectedRoute)) {
    errors.push(
      `Expected ${fixture.expectedRoute} after reload but landed on ${finalPath}`,
    );
  }

  await assertHealthyShell(page, errors);

  const snapshot = await readRuntimeSnapshot(page);
  if (snapshot.serviceWorkerCount !== 1) {
    errors.push(
      `Expected 1 active service worker in production, found ${snapshot.serviceWorkerCount}`,
    );
  }
  if (!snapshot.hasController) {
    errors.push(
      "Production runtime did not keep an active service worker controller",
    );
  }
  if (snapshot.cacheKeys.includes("eduflow-v1")) {
    errors.push("Production runtime kept the legacy eduflow-v1 cache");
  }
  if (!snapshot.cacheKeys.some((name) => name.startsWith("eduflow-runtime-"))) {
    errors.push("Production runtime did not create the versioned runtime cache");
  }

  await context.close();

  return {
    fixture,
    errors,
    diagnostics,
  };
}

async function runProdRuntimeAudit(browser: import("playwright").Browser) {
  const baseContext = await browser.newContext({
    viewport: { width: 1600, height: 1000 },
  });
  const basePage = await baseContext.newPage();
  const baseErrors: string[] = [];

  const baseAudit = await captureDiagnostics(basePage, async () => {
    await basePage.goto(BASE_URL, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    await waitForSingleServiceWorker(basePage, baseErrors);
    await waitForRuntimeSettled(basePage);
    await basePage.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
    await waitForRuntimeSettled(basePage);
  });

  await assertHealthyShell(basePage, baseErrors);

  const baseSnapshot = await readRuntimeSnapshot(basePage);
  if (baseSnapshot.serviceWorkerCount !== 1) {
    baseErrors.push(
      `Expected 1 active service worker in production, found ${baseSnapshot.serviceWorkerCount}`,
    );
  }
  if (baseSnapshot.cacheKeys.includes("eduflow-v1")) {
    baseErrors.push("Production runtime kept the legacy eduflow-v1 cache");
  }

  await baseContext.close();

  const roleResults = [];
  for (const fixture of PROD_RUNTIME_ROLES) {
    roleResults.push(await loginAndReload(browser, fixture));
  }

  return {
    baseErrors,
    baseDiagnostics: baseAudit.diagnostics,
    roleResults,
  };
}

async function main() {
  await assertServerReachable();

  const browser = await chromium.launch({ headless: PLAYWRIGHT_HEADLESS });

  try {
    console.log("============================================================");
    console.log(`           ${MODE.toUpperCase()} RUNTIME/PWA AUDIT`);
    console.log("============================================================");
    console.log(`Using audit base URL: ${BASE_URL}`);

    if (MODE === "dev") {
      const result = await runDevRuntimeAudit(browser);
      const issues = [
        ...result.errors,
        ...result.diagnostics.apiFailures,
        ...result.diagnostics.requestFailures,
        ...result.diagnostics.pageErrors,
        ...result.diagnostics.consoleErrors,
      ];

      if (issues.length === 0) {
        console.log("PASS dev runtime cleanup and reload stability");
        return;
      }

      console.log("FAIL dev runtime cleanup and reload stability");
      for (const issue of issues) {
        console.log(`  ${issue}`);
      }
      process.exit(1);
    }

    const result = await runProdRuntimeAudit(browser);
    const issues = [
      ...result.baseErrors,
      ...result.baseDiagnostics.apiFailures,
      ...result.baseDiagnostics.requestFailures,
      ...result.baseDiagnostics.pageErrors,
      ...result.baseDiagnostics.consoleErrors,
      ...result.roleResults.flatMap((roleResult) => [
        ...roleResult.errors.map((error) => `${roleResult.fixture.role}: ${error}`),
        ...roleResult.diagnostics.apiFailures.map(
          (error) => `${roleResult.fixture.role}: ${error}`,
        ),
        ...roleResult.diagnostics.requestFailures.map(
          (error) => `${roleResult.fixture.role}: ${error}`,
        ),
        ...roleResult.diagnostics.pageErrors.map(
          (error) => `${roleResult.fixture.role}: ${error}`,
        ),
        ...roleResult.diagnostics.consoleErrors.map(
          (error) => `${roleResult.fixture.role}: ${error}`,
        ),
      ]),
    ];

    if (issues.length === 0) {
      console.log("PASS production runtime registration, reload, and login stability");
      return;
    }

    console.log("FAIL production runtime registration, reload, and login stability");
    for (const issue of issues) {
      console.log(`  ${issue}`);
    }
    process.exit(1);
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error("Runtime browser audit failed:", error);
  process.exit(1);
});
