import { chromium, type BrowserContext, type Page } from "playwright";
import { getDemoLoginCredentials } from "./demo-auth-fixture";

const BASE_URL = process.env.AUDIT_BASE_URL || "http://localhost:5000";
const LOGIN_URL = `${BASE_URL}/login`;
const PLAYWRIGHT_HEADLESS = process.env.PLAYWRIGHT_HEADLESS !== "0";

const PROVIDER_DEMO = getDemoLoginCredentials("provider");
const SCHOOL_ADMIN_DEMO = getDemoLoginCredentials("admin");
const INDIVIDUAL_DEMO = getDemoLoginCredentials("individual");
const LOGIN_FORM_EMAIL_SELECTOR =
  'input[name="email"][placeholder="admin@school.edu"]';

function normalizePath(path: string) {
  if (!path) return "/";
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

async function clearSession(page: Page, context: BrowserContext) {
  await context.clearCookies();
  await page.goto(LOGIN_URL, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.reload({ waitUntil: "domcontentloaded" });
}

async function getLoginForm(page: Page) {
  const emailInput = page.locator(LOGIN_FORM_EMAIL_SELECTOR);
  await emailInput.waitFor({ state: "visible", timeout: 10000 });
  return emailInput.locator("xpath=ancestor::form");
}

async function loginViaUi(
  page: Page,
  context: BrowserContext,
  credentials: { email: string; password: string },
  expectedRoute: string,
  label: string,
) {
  await clearSession(page, context);

  const loginForm = await getLoginForm(page);
  await loginForm.locator('input[name="email"]').fill(credentials.email);
  await loginForm.locator('input[name="password"]').fill(credentials.password);

  await Promise.all([
    page.waitForURL(
      (url) => normalizePath(url.pathname) === normalizePath(expectedRoute),
      { timeout: 30000 },
    ),
    loginForm.locator('button[type="submit"]').click(),
  ]);

  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  console.log(`PASS ${label} login redirected to ${new URL(page.url()).pathname}`);
}

async function gotoAuditRoute(page: Page, routePath: string) {
  const targetUrl = `${BASE_URL}${routePath}`;
  const normalizedTarget = normalizePath(routePath);

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      await page.goto(targetUrl, {
        waitUntil: "networkidle",
        timeout: 30000,
      });
      await page.waitForURL(
        (url) => normalizePath(url.pathname) === normalizedTarget,
        { timeout: 10000 },
      );
      return;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const canRetry =
        attempt < 3 && message.includes("interrupted by another navigation");
      if (!canRetry) {
        throw error;
      }
      await page.waitForLoadState("domcontentloaded", { timeout: 5000 }).catch(
        () => {},
      );
      await page.waitForTimeout(250);
    }
  }
}

async function assertProviderBoundary(page: Page) {
  await gotoAuditRoute(page, "/pv/schools/all");

  const createSchoolVisible = await page
    .getByText("Create School", { exact: true })
    .isVisible()
    .catch(() => false);
  const schoolAdminCopyVisible = await page
    .getByText(/first school-admin credential/i)
    .isVisible()
    .catch(() => false);

  if (!createSchoolVisible || !schoolAdminCopyVisible) {
    throw new Error(
      "Provider schools page did not show the first school-admin provisioning copy",
    );
  }

  console.log(
    "PASS provider school screen frames school creation as first school-admin provisioning",
  );
}

async function assertSchoolAdminBoundary(page: Page) {
  await gotoAuditRoute(page, "/platform/profiles");

  const addUserButton = page.getByRole("button", { name: /Add User/i });
  await addUserButton.waitFor({ state: "visible", timeout: 10000 });
  await addUserButton.click();

  const roleSelect = page.locator("#add-user-form select");
  await roleSelect.waitFor({ state: "visible", timeout: 10000 });

  const options = (await roleSelect.locator("option").allTextContents())
    .map((value) => value.trim())
    .filter(Boolean);
  const expected = ["Teacher", "Parent", "Student"];
  const forbidden = ["Admin", "Provider", "Individual"].filter((value) =>
    options.includes(value),
  );

  if (JSON.stringify(options) !== JSON.stringify(expected)) {
    throw new Error(
      `Expected school-admin role options ${JSON.stringify(expected)}, received ${JSON.stringify(options)}`,
    );
  }

  if (forbidden.length > 0) {
    throw new Error(
      `School-admin Add User modal exposed forbidden roles: ${forbidden.join(", ")}`,
    );
  }

  console.log(
    `PASS school-admin Add User modal only exposes ${options.join(", ")}`,
  );
}

async function main() {
  const browser = await chromium.launch({ headless: PLAYWRIGHT_HEADLESS });
  const context = await browser.newContext({
    viewport: { width: 1600, height: 1000 },
  });
  const page = await context.newPage();

  try {
    await page.goto(LOGIN_URL, { waitUntil: "domcontentloaded", timeout: 30000 });
    await getLoginForm(page);

    const formCount = await page.locator("form").count();
    if (formCount !== 2) {
      throw new Error(`Expected 2 auth forms on ${LOGIN_URL}, found ${formCount}`);
    }
    console.log(`PASS login page exposes two auth forms (${formCount})`);

    await loginViaUi(
      page,
      context,
      PROVIDER_DEMO,
      "/pv/overview/dashboard",
      "provider",
    );
    await assertProviderBoundary(page);

    await loginViaUi(
      page,
      context,
      SCHOOL_ADMIN_DEMO,
      "/dashboard/overview",
      "school-admin",
    );
    await assertSchoolAdminBoundary(page);

    await loginViaUi(
      page,
      context,
      INDIVIDUAL_DEMO,
      "/i/home/overview",
      "individual",
    );

    console.log("PASS canonical role boundary browser audit completed");
  } finally {
    await context.close();
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
