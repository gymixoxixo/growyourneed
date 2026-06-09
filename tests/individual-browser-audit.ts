import path from "path";
import { chromium, type Page } from "playwright";
import { footerAppIds, footerAppTabIds } from "../apps/web/src/types/footer-apps";
import { getDemoLoginCredentials } from "./demo-auth-fixture";

const BASE_URL = process.env.AUDIT_BASE_URL || "http://localhost:5000";
const PLAYWRIGHT_HEADLESS = process.env.PLAYWRIGHT_HEADLESS !== "0";

const INDIVIDUAL_DEMO = getDemoLoginCredentials("individual");

const individualCoreRoutes = [
  "/i/home/overview",
  "/i/home/today",
  "/i/home/insights",
  "/i/home/recommendations",
  "/i/home/activity",
  "/i/home/timeline",
  "/i/home/notifications",
  "/i/documents/library",
  "/i/documents/uploads",
  "/i/documents/knowledge",
  "/i/assistant/chat",
  "/i/assistant/knowledge",
  "/i/billing/plan",
  "/i/billing/history",
  "/i/finance/clients",
  "/i/finance/invoices",
  "/i/finance/templates",
  "/i/finance/import",
  "/i/finance/reports",
  "/i/support/tickets",
  "/i/support/help",
  "/i/account/profile",
  "/i/account/security",
];

const individualFooterAppRoutes = footerAppIds.flatMap((appId) =>
  footerAppTabIds[appId].map((tabId) => `/i/apps/${appId}/${tabId}`),
);

const individualRoutes = [...individualCoreRoutes, ...individualFooterAppRoutes];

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

function isRetryableNavigationIssue(message: string) {
  return message.includes("net::ERR_ABORTED");
}

function isRetryableBrowserResourceIssue(message: string) {
  return message.includes("net::ERR_INSUFFICIENT_RESOURCES");
}

function isRetryableMinimalContentIssue(message: string) {
  return message === "Page appears blank or has minimal content";
}

function isIgnorableConsoleError(message: string) {
  return (
    message.includes("[vite] failed to connect to websocket") ||
    (message.includes("WebSocket connection to") &&
      message.includes("failed: Error during WebSocket handshake")) ||
    message.includes("localhost:24678") ||
    message.includes("status of 426 (Upgrade Required)")
  );
}

async function seedSession(page: Page) {
  const response = await page.request.post(`${BASE_URL}/api/auth/login`, {
    data: INDIVIDUAL_DEMO,
  });

  if (!response.ok()) {
    throw new Error(`Individual login failed with status ${response.status()}`);
  }

  const session = (await response.json()) as {
    token?: string;
    refreshToken?: string;
    user?: unknown;
  };

  if (!(session.token && session.refreshToken && session.user)) {
    throw new Error("Individual login did not return a complete auth session");
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
    try {
      await page.evaluate((authSession) => {
        localStorage.setItem("auth_token", authSession.token);
        localStorage.setItem("refresh_token", authSession.refreshToken);
        localStorage.setItem("user", JSON.stringify(authSession.user));
      }, session);
      return;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown session seed error";
      if (!message.includes("Execution context was destroyed") || attempt === 2) {
        throw error;
      }
      await page.waitForLoadState("domcontentloaded").catch(() => undefined);
    }
  }
}

function attachObservers(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const apiFailures: string[] = [];
  const requestFailures: string[] = [];

  const onConsole = (message: { type(): string; text(): string }) => {
    if (message.type() === "error") {
      const text = message.text();
      if (!isIgnorableConsoleError(text)) {
        consoleErrors.push(text);
      }
    }
  };
  const onPageError = (error: Error) => pageErrors.push(error.message);
  const onResponse = (response: { url(): string; status(): number }) => {
    const url = response.url();
    if (!(url.startsWith(BASE_URL) && url.includes("/api/"))) return;
    if (response.status() >= 400) {
      apiFailures.push(`${response.status()} ${url}`);
    }
  };
  const onRequestFailed = (request: {
    url(): string;
    failure(): { errorText?: string } | null;
  }) => {
    const url = request.url();
    if (!url.startsWith(BASE_URL)) return;
    const errorText = request.failure()?.errorText || "request failed";
    if (errorText.includes("net::ERR_ABORTED")) return;
    requestFailures.push(`${url} :: ${errorText}`);
  };

  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  page.on("response", onResponse);
  page.on("requestfailed", onRequestFailed);

  return {
    consoleErrors,
    pageErrors,
    apiFailures,
    requestFailures,
    detach() {
      page.removeListener("console", onConsole);
      page.removeListener("pageerror", onPageError);
      page.removeListener("response", onResponse);
      page.removeListener("requestfailed", onRequestFailed);
    },
  };
}

async function auditRoute(page: Page, route: string): Promise<AuditResult> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const observers = attachObservers(page);
    let error: string | undefined;

    try {
      await page.goto(`${BASE_URL}${route}`, {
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
        observers.pageErrors.push("React error boundary triggered");
      }

      const hasNotFound = await page
        .locator("text=Page Not Found")
        .first()
        .isVisible()
        .catch(() => false);
      if (hasNotFound) {
        observers.pageErrors.push("404 - Page not found");
      }

      const bodyText = await page.textContent("body");
      const hasMeaningfulLayout = await page.evaluate(() => {
        const selectors = [
          "main",
          "h1",
          "h2",
          "h3",
          "button",
          "input",
          "textarea",
          "select",
          '[role="tablist"]',
          '[role="grid"]',
        ];

        return selectors.some((selector) =>
          Array.from(document.querySelectorAll(selector)).some((element) => {
            const node = element as HTMLElement;
            const style = window.getComputedStyle(node);
            const rect = node.getBoundingClientRect();
            return (
              style.display !== "none" &&
              style.visibility !== "hidden" &&
              rect.width > 0 &&
              rect.height > 0
            );
          }),
        );
      });

      if ((!bodyText || bodyText.trim().length < 50) && !hasMeaningfulLayout) {
        observers.pageErrors.push("Page appears blank or has minimal content");
      }
    } catch (routeError) {
      error = routeError instanceof Error ? routeError.message : "Unknown route error";
    }

    observers.detach();

    const combinedIssues = [
      ...(error ? [error] : []),
      ...observers.apiFailures,
      ...observers.requestFailures,
      ...observers.pageErrors,
      ...observers.consoleErrors,
    ];

    if (
      attempt === 0 &&
      combinedIssues.some(
        (message) =>
          isRetryableOptimizeDepIssue(message) ||
          isRetryableNavigationIssue(message) ||
          isRetryableBrowserResourceIssue(message) ||
          isRetryableMinimalContentIssue(message),
      )
    ) {
      await page.waitForTimeout(1200);
      continue;
    }

    return {
      route,
      status: combinedIssues.length > 0 ? "fail" : "pass",
      error,
      consoleErrors: observers.consoleErrors,
      pageErrors: observers.pageErrors,
      apiFailures: observers.apiFailures,
      requestFailures: observers.requestFailures,
    };
  }

  return {
    route,
    status: "fail",
    error: "Route audit did not produce a result",
    consoleErrors: [],
    pageErrors: [],
    apiFailures: [],
    requestFailures: [],
  };
}

async function waitForVisible(page: Page, selector: string, timeout = 15000) {
  await page.locator(selector).first().waitFor({ state: "visible", timeout });
}

async function auditFlow(page: Page, name: string, run: () => Promise<void>): Promise<AuditResult> {
  const observers = attachObservers(page);
  let error: string | undefined;

  try {
    await run();
  } catch (flowError) {
    error = flowError instanceof Error ? flowError.message : "Unknown flow failure";
  }

  observers.detach();

  const combinedIssues = [
    ...(error ? [error] : []),
    ...observers.apiFailures,
    ...observers.requestFailures,
    ...observers.pageErrors,
    ...observers.consoleErrors,
  ];

  return {
    route: `flow:${name}`,
    status: combinedIssues.length > 0 ? "fail" : "pass",
    error,
    consoleErrors: observers.consoleErrors,
    pageErrors: observers.pageErrors,
    apiFailures: observers.apiFailures,
    requestFailures: observers.requestFailures,
  };
}

async function main() {
  const browser = await chromium.launch({ headless: PLAYWRIGHT_HEADLESS });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
  });
  let page = await context.newPage();

  console.log(
    "â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•",
  );
  console.log("        INDIVIDUAL BROWSER ROUTE + FLOW AUDIT");
  console.log(
    "â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•\n",
  );

  await seedSession(page);

  const results: AuditResult[] = [];

  for (const [index, route] of individualRoutes.entries()) {
    if (index > 0 && index % 12 === 0) {
      await page.close();
      page = await context.newPage();
    }

    const result = await auditRoute(page, route);
    results.push(result);

    const icon = result.status === "pass" ? "PASS" : "FAIL";
    console.log(`${icon} ${route}`);
    if (result.error) console.log(`  Error: ${result.error}`);
    for (const item of [
      ...result.apiFailures,
      ...result.requestFailures,
      ...result.pageErrors,
      ...result.consoleErrors,
    ]) {
      console.log(`  ${item}`);
    }
  }

  const noteTitle = `Audit Note ${Date.now()}`;
  const ticketSubject = `Audit Ticket ${Date.now()}`;
  const profilePhone = `+1 555 ${String(Date.now()).slice(-4)}`;
  const financeClientName = `Audit Client ${Date.now()}`;
  const financeTemplateName = `Audit Template ${Date.now()}`;
  const knowledgeFilePath = path.resolve("docs", "INDIVIDUAL_DASHBOARD.md");

  const flowResults: AuditResult[] = [];

  flowResults.push(
    await auditFlow(page, "footer-app-shell", async () => {
      await page.goto(`${BASE_URL}/i/apps/not-real/movies`, {
        waitUntil: "networkidle",
      });
      await page.waitForURL(/\/i\/home\/overview/);

      await page.goto(`${BASE_URL}/i/apps/media`, {
        waitUntil: "networkidle",
      });
      await page.waitForURL(/\/i\/apps\/media\/movies/);

      await page.goto(`${BASE_URL}/i/apps/media/not-real`, {
        waitUntil: "networkidle",
      });
      await page.waitForURL(/\/i\/apps\/media\/movies/);

      await page.goto(`${BASE_URL}/i/home/overview`, {
        waitUntil: "networkidle",
      });

      await page.getByRole("button", { name: /show quick actions|hide quick actions/i }).click();
      await page.getByRole("button", { name: "Media" }).click();
      await page.waitForURL(/\/i\/apps\/media\/movies/);
      await waitForVisible(page, '[role="tab"][aria-selected="true"]');
      await waitForVisible(page, "text=Movies");
      await waitForVisible(page, "text=Series");
      await waitForVisible(page, "text=Anime");
      await waitForVisible(page, "text=Live TV");

      await page.getByRole("tab", { name: "Series" }).click();
      await page.waitForURL(/\/i\/apps\/media\/series/);

      await page.getByRole("button", { name: "Studio" }).click();
      await page.waitForURL(/\/i\/apps\/studio\/canva/);
      await waitForVisible(page, "text=Canva");
      await waitForVisible(page, "text=Images");
      await waitForVisible(page, "text=Video");
      await waitForVisible(page, "text=Coder");
      await waitForVisible(page, "text=Office");

      await page.getByRole("button", { name: "Religion" }).click();
      await page.waitForURL(/\/i\/apps\/religion\/prayer/);
      await waitForVisible(page, "text=Prayer");
      await waitForVisible(page, "text=Quran");
      await waitForVisible(page, "text=Duas");
      await waitForVisible(page, "text=Lectures");
      await waitForVisible(page, "text=Qibla");

      await page.getByRole("button", { name: "Sport" }).click();
      await page.waitForURL(/\/i\/apps\/sport\/live/);
      await waitForVisible(page, "text=Live");
      await waitForVisible(page, "text=Scores");
      await waitForVisible(page, "text=Teams");
      await waitForVisible(page, "text=Highlights");
      await waitForVisible(page, "text=Fitness");
    }),
  );

  flowResults.push(
    await auditFlow(page, "documents", async () => {
      await page.goto(`${BASE_URL}/i/documents/uploads`, {
        waitUntil: "networkidle",
      });

      await page.locator('[data-testid="individual-quick-note-title"]').fill(noteTitle);
      await page
        .locator('[data-testid="individual-quick-note-content"]')
        .fill("This note was created by the browser audit to verify the individual library flow.");

      await Promise.all([
        page.waitForResponse(
          (response) =>
            response.url().includes("/api/documents") &&
            response.request().method() === "POST" &&
            response.status() < 400,
          { timeout: 45000 },
        ),
        page.locator('[data-testid="individual-quick-note-submit"]').click(),
      ]);
      await waitForVisible(page, '[data-testid="individual-quick-note-feedback"]');

      await page
        .locator('[data-testid="individual-upload-input"]')
        .setInputFiles(knowledgeFilePath);
      await page
        .locator('[data-testid="individual-knowledge-list"]')
        .getByText("INDIVIDUAL_DASHBOARD")
        .first()
        .waitFor({ state: "visible", timeout: 45000 });

      await page.goto(`${BASE_URL}/i/documents/library`, {
        waitUntil: "networkidle",
      });
      await waitForVisible(page, '[data-testid="individual-library-list"]');
      await page
        .locator('[data-testid="individual-library-list"]')
        .getByText(noteTitle)
        .first()
        .waitFor({ state: "visible", timeout: 15000 });

      await page.goto(`${BASE_URL}/i/documents/knowledge`, {
        waitUntil: "networkidle",
      });
      await waitForVisible(page, "text=Knowledge Vault");
    }),
  );

  flowResults.push(
    await auditFlow(page, "assistant", async () => {
      await page.goto(`${BASE_URL}/i/assistant/chat`, {
        waitUntil: "networkidle",
      });

      await Promise.race([
        waitForVisible(page, "text=Connected", 20000),
        waitForVisible(page, "text=Starting Ollama", 20000),
        waitForVisible(page, "text=Offline", 20000),
        waitForVisible(page, "text=Model missing", 20000),
      ]);

      const startButton = page.getByRole("button", { name: "Start Ollama" });
      if (await startButton.isVisible().catch(() => false)) {
        await startButton.click();
      }

      await page
        .locator('textarea[placeholder*="Ask anything about your documents"]')
        .fill("Summarize what is in my workspace in one short sentence.");
      const sendReady = await page
        .waitForFunction(
          () => {
            const sendButton = Array.from(document.querySelectorAll("button")).find(
              (button) => button.textContent?.trim() === "Send",
            ) as HTMLButtonElement | undefined;
            return Boolean(sendButton && !sendButton.disabled);
          },
          undefined,
          { timeout: 30000 },
        )
        .then(() => true)
        .catch(() => false);

      if (sendReady) {
        await Promise.all([
          page.waitForRequest(
            (request) =>
              request.url().includes("/api/concierge/chat/stream") && request.method() === "POST",
            { timeout: 45000 },
          ),
          page.getByRole("button", { name: "Send" }).click(),
        ]);

        await Promise.race([
          page.waitForFunction(
            () => {
              const input = document.querySelector(
                'textarea[placeholder*="Ask anything about your documents"]',
              ) as HTMLTextAreaElement | null;
              return input?.value === "";
            },
            undefined,
            { timeout: 30000 },
          ),
          waitForVisible(page, '[data-testid="individual-assistant-feedback-positive"]', 30000),
          waitForVisible(page, '[data-testid="individual-assistant-stream-error"]', 30000),
        ]);
      } else {
        await Promise.race([
          page.getByRole("button", { name: "Send" }).waitFor({
            state: "visible",
            timeout: 15000,
          }),
          waitForVisible(page, "text=Offline", 15000),
          waitForVisible(page, "text=Model missing", 15000),
          waitForVisible(page, "text=Starting Ollama", 15000),
          waitForVisible(page, "text=Start Ollama", 15000),
          waitForVisible(page, "text=Run:", 15000),
        ]);
      }

      await page.goto(`${BASE_URL}/i/assistant/knowledge`, {
        waitUntil: "networkidle",
      });
      await waitForVisible(page, "text=Knowledge Base");
    }),
  );

  flowResults.push(
    await auditFlow(page, "support", async () => {
      await page.goto(`${BASE_URL}/i/support/tickets`, {
        waitUntil: "networkidle",
      });

      await page.locator('input[placeholder="What do you need help with?"]').fill(ticketSubject);
      await page.getByLabel("Category").selectOption("billing");
      await page.getByLabel("Priority").selectOption("high");
      await page
        .locator('textarea[placeholder*="Describe the issue"]')
        .fill(
          "This ticket verifies the browser audit can submit support requests from the individual workspace.",
        );

      await Promise.all([
        page.waitForRequest(
          (request) =>
            request.url().includes("/api/support/tickets") && request.method() === "POST",
          { timeout: 30000 },
        ),
        page.getByRole("button", { name: "Submit ticket" }).click(),
      ]);
      await waitForVisible(page, `text=${ticketSubject}`);
    }),
  );

  flowResults.push(
    await auditFlow(page, "account", async () => {
      await page.goto(`${BASE_URL}/i/account/profile`, {
        waitUntil: "networkidle",
      });

      await page.getByLabel("Phone").fill(profilePhone);
      const profileResponse = page.waitForResponse(
        (response) =>
          response.url().includes("/api/auth/me") &&
          response.request().method() === "PATCH" &&
          response.status() < 400,
      );
      await page.getByRole("button", { name: "Save profile" }).click();
      await profileResponse;

      await page.goto(`${BASE_URL}/i/account/security`, {
        waitUntil: "networkidle",
      });
      await waitForVisible(page, "text=Active Sessions");
    }),
  );

  flowResults.push(
    await auditFlow(page, "billing", async () => {
      await page.goto(`${BASE_URL}/i/billing/plan`, {
        waitUntil: "networkidle",
      });
      await waitForVisible(page, "text=Subscription Status");

      await page.goto(`${BASE_URL}/i/billing/history`, {
        waitUntil: "networkidle",
      });
      await waitForVisible(page, "text=Invoices");
    }),
  );

  flowResults.push(
    await auditFlow(page, "finance", async () => {
      const gotoFinanceRoute = async (route: string) => {
        for (let attempt = 0; attempt < 2; attempt += 1) {
          try {
            await page.goto(`${BASE_URL}${route}`, {
              waitUntil: "networkidle",
            });
            return;
          } catch (error) {
            const message = error instanceof Error ? error.message : "Unknown navigation error";
            if (attempt === 1 || !isRetryableNavigationIssue(message)) {
              throw error;
            }
            await page.waitForTimeout(1200);
          }
        }
      };

      await gotoFinanceRoute("/i/finance/clients");

      const clientNameInput = page.locator('input[placeholder="Name"]').first();
      const clientComposerVisible = await clientNameInput.isVisible().catch(() => false);
      if (!clientComposerVisible) {
        await page.getByRole("button", { name: "Create client" }).first().click();
      }
      await page.locator('input[placeholder="Name"]').fill(financeClientName);
      await page.locator('input[placeholder="Email"]').fill(`finance-${Date.now()}@example.com`);
      await page.locator('input[placeholder="Phone"]').fill("+1 555 0101");

      const clientResponse = page.waitForResponse(
        (response) =>
          response.url().includes("/api/individual/finance/clients") &&
          response.request().method() === "POST" &&
          response.status() < 400,
        { timeout: 45000 },
      );
      await page
        .locator("section")
        .filter({ hasText: "Client composer" })
        .getByRole("button", { name: "Create client" })
        .click();
      await clientResponse;
      await waitForVisible(page, `text=${financeClientName}`);

      await gotoFinanceRoute("/i/finance/invoices");
      const invoiceAmountInput = page.locator('input[placeholder="Amount"]').first();
      const invoiceComposerVisible = await invoiceAmountInput.isVisible().catch(() => false);
      if (!invoiceComposerVisible) {
        await page.getByRole("button", { name: "New invoice" }).click();
      }
      await page.getByLabel("Client").selectOption({ label: financeClientName });
      await page.locator('input[placeholder="Amount"]').fill("125");

      const invoiceResponse = page.waitForResponse(
        (response) =>
          response.url().includes("/api/individual/finance/invoices") &&
          response.request().method() === "POST" &&
          response.status() < 400,
        { timeout: 45000 },
      );
      await page
        .locator("section")
        .filter({ hasText: "Invoice composer" })
        .getByRole("button", { name: "Create invoice" })
        .click();
      await invoiceResponse;
      await waitForVisible(page, "text=INV-");

      await gotoFinanceRoute("/i/finance/templates");
      await page.getByRole("textbox", { name: /^Name$/ }).fill(financeTemplateName);
      await page
        .getByRole("textbox", { name: /^Subject$/ })
        .fill(`Invoice follow-up ${Date.now()}`);

      const templateResponse = page.waitForResponse(
        (response) =>
          response.url().includes("/api/individual/finance/templates") &&
          response.request().method() === "POST" &&
          response.status() < 400,
        { timeout: 45000 },
      );
      await page
        .locator("section")
        .filter({ hasText: "Template editor" })
        .getByRole("button", { name: "Create template" })
        .evaluate((button) => {
          (button as HTMLButtonElement).click();
        });
      await templateResponse;
      await waitForVisible(page, `text=${financeTemplateName}`);

      await gotoFinanceRoute("/i/finance/import");
      const previewResponse = page.waitForResponse(
        (response) =>
          response.url().includes("/api/individual/finance/import/clients/preview") &&
          response.request().method() === "POST" &&
          response.status() < 400,
        { timeout: 45000 },
      );
      await page
        .getByRole("button", { name: "Preview import" })
        .first()
        .evaluate((button) => {
          (button as HTMLButtonElement).click();
        });
      await previewResponse;
      await waitForVisible(page, "text=Commit import");

      const commitResponse = page.waitForResponse(
        (response) =>
          response.url().includes("/api/individual/finance/import/clients/commit") &&
          response.request().method() === "POST" &&
          response.status() < 400,
        { timeout: 45000 },
      );
      await page.getByRole("button", { name: "Commit import" }).evaluate((button) => {
        (button as HTMLButtonElement).click();
      });
      await commitResponse;

      await gotoFinanceRoute("/i/finance/reports");
      await waitForVisible(page, "text=Recent invoices");
    }),
  );

  for (const result of flowResults) {
    results.push(result);
    const icon = result.status === "pass" ? "PASS" : "FAIL";
    console.log(`${icon} ${result.route}`);
    if (result.error) console.log(`  Error: ${result.error}`);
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

  console.log(
    "\nâ•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•",
  );
  console.log("                    AUDIT SUMMARY");
  console.log(
    "â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•",
  );
  console.log(`Total:  ${results.length}`);
  console.log(`Pass:   ${results.length - failures.length}`);
  console.log(`Fail:   ${failures.length}`);

  await context.close();
  await browser.close();

  process.exit(failures.length > 0 ? 1 : 0);
}

main().catch((error) => {
  console.error("Individual browser audit failed:", error);
  process.exit(1);
});
