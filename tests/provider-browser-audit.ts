import { chromium, type BrowserContext, type Page } from "playwright";
import { footerAppIds, footerAppTabIds } from "../src/types/footer-apps";
import { getDemoLoginCredentials } from "./demo-auth-fixture";

const BASE_URL = process.env.AUDIT_BASE_URL || "http://localhost:5000";
const PLAYWRIGHT_HEADLESS = process.env.PLAYWRIGHT_HEADLESS !== "0";

const PROVIDER_DEMO = getDemoLoginCredentials("provider");

interface ProviderRouteConfig {
  route: string;
  view?: string;
}

const providerShellRoutes: ProviderRouteConfig[] = [
  { route: "/pv/overview/dashboard", view: "overview-dashboard" },
  { route: "/pv/overview/alerts", view: "overview-alerts" },
  { route: "/pv/overview/activity", view: "overview-activity" },
  { route: "/pv/schools/all", view: "schools-all" },
  { route: "/pv/schools/lifecycle", view: "schools-lifecycle" },
  { route: "/pv/schools/usage", view: "schools-usage" },
  { route: "/pv/clients/directory", view: "clients-directory" },
  { route: "/pv/clients/individuals", view: "clients-individuals" },
  { route: "/pv/clients/identity", view: "clients-identity" },
  { route: "/pv/billing/revenue", view: "billing-revenue" },
  { route: "/pv/billing/invoices", view: "billing-invoices" },
  { route: "/pv/billing/plans", view: "billing-plans" },
  { route: "/pv/growth/funnel", view: "growth-funnel" },
  { route: "/pv/growth/sources", view: "growth-sources" },
  { route: "/pv/growth/trend", view: "growth-trend" },
  { route: "/pv/analytics/adoption", view: "analytics-adoption" },
  { route: "/pv/analytics/revenue", view: "analytics-revenue" },
  { route: "/pv/analytics/schools", view: "analytics-schools" },
  { route: "/pv/broadcasts/composer", view: "broadcasts-composer" },
  { route: "/pv/broadcasts/history", view: "broadcasts-history" },
  { route: "/pv/support/tickets", view: "support-tickets" },
  { route: "/pv/support/resolution", view: "support-resolution" },
  { route: "/pv/compliance/overview", view: "compliance-overview" },
  { route: "/pv/compliance/reports", view: "compliance-reports" },
  { route: "/pv/marketplace/modules", view: "marketplace-modules" },
  { route: "/pv/marketplace/featured", view: "marketplace-featured" },
  { route: "/pv/settings/profile", view: "settings-profile" },
  { route: "/pv/settings/theme", view: "settings-theme" },
  { route: "/pv/settings/integrations", view: "settings-integrations" },
];

const providerFooterAppRoutes: ProviderRouteConfig[] = footerAppIds.flatMap(
  (appId) =>
    footerAppTabIds[appId].map((tabId) => ({
      route: `/pv/apps/${appId}/${tabId}`,
    })),
);

const providerRoutes: ProviderRouteConfig[] = [
  ...providerShellRoutes,
  ...providerFooterAppRoutes,
];

interface AuditResult {
  route: string;
  status: "pass" | "fail";
  error?: string;
  consoleErrors: string[];
  pageErrors: string[];
  apiFailures: string[];
  requestFailures: string[];
}

function isRetryableOptimizeDepIssue(message: string) {
  return (
    message.includes("Outdated Optimize Dep") ||
    message.includes("Failed to fetch dynamically imported module")
  );
}

async function seedSession(page: Page) {
  const response = await page.request.post(`${BASE_URL}/api/auth/login`, {
    data: PROVIDER_DEMO,
  });

  if (!response.ok()) {
    throw new Error(`Provider login failed with status ${response.status()}`);
  }

  const session = (await response.json()) as {
    token?: string;
    refreshToken?: string;
    user?: {
      id?: string;
      email?: string;
      name?: string;
      role?: string;
    };
  };

  if (!session.token || !session.refreshToken || !session.user) {
    throw new Error("Provider login did not return a complete auth session");
  }

  await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
  await page.evaluate((authSession) => {
    localStorage.setItem("auth_token", authSession.token);
    localStorage.setItem("refresh_token", authSession.refreshToken);
    localStorage.setItem("user", JSON.stringify(authSession.user));
  }, session);
}

async function setLanguage(page: Page, language: "en" | "ar") {
  await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
  await page.evaluate((lng) => {
    localStorage.setItem("i18nextLng", lng);
  }, language);
}

async function runFailureStateCheck(
  context: BrowserContext,
  config: {
    label: string;
    route: string;
    apiPattern: string;
  },
) {
  const page = await context.newPage();
  await setLanguage(page, "en");
  await page.route(config.apiPattern, async (route) => {
    await route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({
        status: "error",
        message: `${config.label} forced failure`,
      }),
    });
  });

  try {
    await page.goto(`${BASE_URL}${config.route}`, {
      waitUntil: "networkidle",
      timeout: 30000,
    });
    await page.waitForTimeout(300);

    const hasUnavailable = await page
      .locator("text=Provider data is unavailable")
      .first()
      .isVisible()
      .catch(() => false);
    const hasRetry = await page
      .getByRole("button", { name: "Retry" })
      .first()
      .isVisible()
      .catch(() => false);

    if (!hasUnavailable || !hasRetry) {
      return `${config.label}: failure state was not rendered correctly`;
    }

    return null;
  } catch (error) {
    return `${config.label}: ${
      error instanceof Error ? error.message : "unexpected failure"
    }`;
  } finally {
    await page.close();
  }
}

async function runMutationMessageCheck(
  context: BrowserContext,
  config: {
    label: string;
    route: string;
    apiPattern: string;
    triggerText: RegExp;
    errorMessage: string;
  },
) {
  const page = await context.newPage();
  await setLanguage(page, "en");
  await page.route(config.apiPattern, async (route) => {
    await route.fulfill({
      status: 409,
      contentType: "application/json",
      body: JSON.stringify({
        status: "error",
        message: config.errorMessage,
      }),
    });
  });

  try {
    await page.goto(`${BASE_URL}${config.route}`, {
      waitUntil: "networkidle",
      timeout: 30000,
    });

    const trigger = page.locator("button").filter({ hasText: config.triggerText }).first();
    const triggerVisible = await trigger.isVisible().catch(() => false);
    if (!triggerVisible) {
      return `${config.label}: could not find mutation trigger`;
    }

    await trigger.click();
    await page.waitForTimeout(400);

    const surfacedMessage = await page
      .locator(`text=${config.errorMessage}`)
      .first()
      .isVisible()
      .catch(() => false);

    if (!surfacedMessage) {
      return `${config.label}: backend error message was not surfaced`;
    }

    return null;
  } catch (error) {
    return `${config.label}: ${
      error instanceof Error ? error.message : "unexpected failure"
    }`;
  } finally {
    await page.close();
  }
}

async function runRtlSmokeCheck(
  context: BrowserContext,
  config: {
    label: string;
    route: string;
    heading: string;
  },
) {
  const page = await context.newPage();
  await setLanguage(page, "ar");

  try {
    await page.goto(`${BASE_URL}${config.route}`, {
      waitUntil: "networkidle",
      timeout: 30000,
    });
    await page.waitForTimeout(300);

    const direction = await page.evaluate(() => document.dir);
    const hasHeading = await page
      .locator(`text=${config.heading}`)
      .first()
      .isVisible()
      .catch(() => false);

    if (direction !== "rtl" || !hasHeading) {
      return `${config.label}: Arabic RTL smoke check failed`;
    }

    return null;
  } catch (error) {
    return `${config.label}: ${
      error instanceof Error ? error.message : "unexpected failure"
    }`;
  } finally {
    await page.close();
  }
}

async function main() {
  const browser = await chromium.launch({ headless: PLAYWRIGHT_HEADLESS });
  const context = await browser.newContext({
    viewport: { width: 1600, height: 1000 },
  });
  const page = await context.newPage();

  console.log("============================================================");
  console.log("          PROVIDER BROWSER ROUTE AUDIT");
  console.log("============================================================\n");

  await seedSession(page);

  const results: AuditResult[] = [];
  for (const routeConfig of providerRoutes) {
    let result: AuditResult | null = null;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      const apiFailures: string[] = [];
      const requestFailures: string[] = [];

      const onConsole = (message: { type(): string; text(): string }) => {
        if (message.type() === "error") {
          consoleErrors.push(message.text());
        }
      };
      const onPageError = (error: Error) => pageErrors.push(error.message);
      const onResponse = (response: { url(): string; status(): number }) => {
        const url = response.url();
        if (!url.startsWith(BASE_URL) || !url.includes("/api/")) return;
        if (response.status() >= 400) {
          apiFailures.push(`${response.status()} ${url}`);
        }
      };
      const onRequestFailed = (request: {
        url(): string;
        failure(): { errorText?: string } | null;
      }) => {
        if (!request.url().startsWith(BASE_URL)) return;
        const errorText = request.failure()?.errorText || "request failed";
        if (errorText.includes("net::ERR_ABORTED")) return;
        requestFailures.push(`${request.url()} :: ${errorText}`);
      };

      page.on("console", onConsole);
      page.on("pageerror", onPageError);
      page.on("response", onResponse);
      page.on("requestfailed", onRequestFailed);

      let error: string | undefined;
      try {
        await page.goto(`${BASE_URL}${routeConfig.route}`, {
          waitUntil: "networkidle",
          timeout: 30000,
        });
        await page.waitForTimeout(400);

        const hasErrorBoundary = await page
          .locator("text=Something went wrong")
          .first()
          .isVisible()
          .catch(() => false);
        if (hasErrorBoundary) {
          pageErrors.push("React error boundary triggered");
        }

        const hasNotFound = await page
          .locator("text=Page Not Found")
          .first()
          .isVisible()
          .catch(() => false);
        if (hasNotFound) {
          pageErrors.push("404 - Page not found");
        }

        if (routeConfig.view) {
          const providerView = page.locator(
            `[data-provider-view="${routeConfig.view}"]`,
          );
          const hasExpectedView = await providerView
            .isVisible()
            .catch(() => false);
          if (!hasExpectedView) {
            pageErrors.push(
              `Expected provider subview '${routeConfig.view}' was not rendered`,
            );
          }
        }

        const bodyText = await page.textContent("body");
        if (!bodyText || bodyText.trim().length < 50) {
          pageErrors.push("Page appears blank or has minimal content");
        }
      } catch (routeError) {
        error =
          routeError instanceof Error
            ? routeError.message
            : "Route audit failed unexpectedly";
      }

      page.removeListener("console", onConsole);
      page.removeListener("pageerror", onPageError);
      page.removeListener("response", onResponse);
      page.removeListener("requestfailed", onRequestFailed);

      const combinedIssues = [
        ...(error ? [error] : []),
        ...apiFailures,
        ...requestFailures,
        ...pageErrors,
        ...consoleErrors,
      ];

      if (
        attempt === 0 &&
        combinedIssues.some((message) => isRetryableOptimizeDepIssue(message))
      ) {
        await page.waitForTimeout(1200);
        continue;
      }

      result = {
        route: routeConfig.route,
        status: combinedIssues.length > 0 ? "fail" : "pass",
        error,
        consoleErrors,
        pageErrors,
        apiFailures,
        requestFailures,
      };
      break;
    }

    if (!result) {
      result = {
        route: routeConfig.route,
        status: "fail",
        error: "Route audit did not produce a result",
        consoleErrors: [],
        pageErrors: [],
        apiFailures: [],
        requestFailures: [],
      };
    }

    results.push(result);

    const icon = result.status === "pass" ? "PASS" : "FAIL";
    console.log(`${icon} ${routeConfig.route}`);
    if (result.error) {
      console.log(`  Error: ${result.error}`);
    }
    for (const item of [
      ...result.apiFailures,
      ...result.requestFailures,
      ...result.pageErrors,
      ...result.consoleErrors,
    ]) {
      console.log(`  ${item}`);
    }
  }

  const failures = results.filter((result) => result.status === "fail");

  console.log("\n============================================================");
  console.log("              FAILURE-STATE VERIFICATION");
  console.log("============================================================");

  const supplementalFailures: string[] = [];

  for (const config of [
    {
      label: "Overview failure state",
      route: "/pv/overview/dashboard",
      apiPattern: "**/api/provider/stats*",
    },
    {
      label: "Billing failure state",
      route: "/pv/billing/revenue",
      apiPattern: "**/api/provider/billing/summary*",
    },
    {
      label: "Growth failure state",
      route: "/pv/growth/funnel",
      apiPattern: "**/api/provider/growth/overview*",
    },
    {
      label: "Analytics failure state",
      route: "/pv/analytics/adoption",
      apiPattern: "**/api/provider/analytics/overview*",
    },
    {
      label: "Compliance failure state",
      route: "/pv/compliance/overview",
      apiPattern: "**/api/provider/compliance/overview*",
    },
    {
      label: "Support failure state",
      route: "/pv/support/tickets",
      apiPattern: "**/api/provider/support/summary*",
    },
    {
      label: "Marketplace failure state",
      route: "/pv/marketplace/modules",
      apiPattern: "**/api/provider/marketplace/overview*",
    },
  ]) {
    const failure = await runFailureStateCheck(context, config);
    if (failure) {
      supplementalFailures.push(failure);
      console.log(`FAIL ${failure}`);
    } else {
      console.log(`PASS ${config.label}`);
    }
  }

  console.log("\n============================================================");
  console.log("              MUTATION ERROR SURFACING");
  console.log("============================================================");

  for (const config of [
    {
      label: "Support mutation error surfacing",
      route: "/pv/support/tickets",
      apiPattern: "**/api/provider/support/tickets/*",
      triggerText: /Assign to me/,
      errorMessage: "Support mutation audit error",
    },
    {
      label: "Marketplace mutation error surfacing",
      route: "/pv/marketplace/modules",
      apiPattern: "**/api/provider/marketplace/modules/*",
      triggerText: /Feature module|Remove featured|Feature/,
      errorMessage: "Marketplace mutation audit error",
    },
  ]) {
    const failure = await runMutationMessageCheck(context, config);
    if (failure) {
      supplementalFailures.push(failure);
      console.log(`FAIL ${failure}`);
    } else {
      console.log(`PASS ${config.label}`);
    }
  }

  console.log("\n============================================================");
  console.log("                   RTL SMOKE PASS");
  console.log("============================================================");

  for (const config of [
    {
      label: "Overview RTL",
      route: "/pv/overview/activity",
      heading: "نشاط المزود",
    },
    {
      label: "Support RTL",
      route: "/pv/support/tickets",
      heading: "طابور الدعم",
    },
    {
      label: "Settings RTL",
      route: "/pv/settings/profile",
      heading: "ملف المزود",
    },
  ]) {
    const failure = await runRtlSmokeCheck(context, config);
    if (failure) {
      supplementalFailures.push(failure);
      console.log(`FAIL ${failure}`);
    } else {
      console.log(`PASS ${config.label}`);
    }
  }

  console.log("\n============================================================");
  console.log("                    AUDIT SUMMARY");
  console.log("============================================================");
  console.log(`Total:  ${results.length}`);
  console.log(`Pass:   ${results.length - failures.length}`);
  console.log(`Fail:   ${failures.length}`);
  console.log(`Extra:  ${supplementalFailures.length === 0 ? "all passed" : `${supplementalFailures.length} failed`}`);

  await context.close();
  await browser.close();

  process.exit(failures.length > 0 || supplementalFailures.length > 0 ? 1 : 0);
}

main().catch((error) => {
  console.error("Provider browser audit failed:", error);
  process.exit(1);
});
