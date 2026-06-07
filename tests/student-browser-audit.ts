import {
  chromium,
  type Browser,
  type BrowserContext,
  type ConsoleMessage,
  type Page,
  type Request as PlaywrightRequest,
  type Response as PlaywrightResponse,
} from "playwright";
import { v4 as uuidv4 } from "uuid";
import { footerAppIds, footerAppTabIds } from "../src/types/footer-apps";
import { studentHeaderButtonsConfig } from "../src/pages/student/StudentApp";
import { getDemoAuthFixture, getDemoLoginCredentials } from "./demo-auth-fixture";
import db from "../backend/db";

const BASE_URL = process.env.AUDIT_BASE_URL || "http://localhost:5000";
const BASE_ORIGIN = new URL(BASE_URL).origin;
const PLAYWRIGHT_HEADLESS = process.env.PLAYWRIGHT_HEADLESS !== "0";
const STUDENT_DEMO = getDemoAuthFixture("student");

interface StudentRouteConfig {
  route: string;
  section: string;
  key: string;
}

interface StudentAuditUser {
  id?: string;
  email?: string;
  name?: string;
  role?: string;
  school_id?: string | null;
}

interface StudentLoginResponse {
  token?: string;
  refreshToken?: string;
  user?: StudentAuditUser;
  data?: {
    token?: string;
    refreshToken?: string;
    user?: StudentAuditUser;
  };
}

interface StudentAuditSession {
  token: string;
  refreshToken: string | null;
  user: StudentAuditUser | null;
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

interface StudentFlowObserver {
  consoleErrors: string[];
  pageErrors: string[];
  apiFailures: string[];
  requestFailures: string[];
  detach: () => void;
}

const studentPagePathMap: Record<string, string> = {
  Today: "today",
  "My Courses": "my-courses",
  Assignments: "assignments",
  Grades: "grades",
  Attendance: "attendance",
  Health: "health",
  Transport: "transport",
  Timetable: "timetable",
  Exams: "exams",
  Messages: "messages",
  Announcements: "announcements",
  Library: "library",
  Profile: "profile",
  Support: "support",
  "AI Tutor": "ai-tutor",
  Discussions: "discussions",
  Content: "content",
  Portfolio: "portfolio",
  Standards: "standards",
  Quizzes: "quizzes",
  Career: "career",
  Goals: "goals",
  Collaborate: "collaborate",
  "Virtual Class": "virtual-class",
};

const studentShellRoutes: StudentRouteConfig[] = Object.entries(
  studentHeaderButtonsConfig,
).flatMap(([section, buttons]) => {
  const pagePath = studentPagePathMap[section];
  if (!pagePath) {
    throw new Error(`Student audit route map is missing section ${section}`);
  }

  return buttons.map((button) => ({
    route: `/s/${pagePath}/${button.key}`,
    section,
    key: button.key,
  }));
});

const studentFooterAppRoutes: StudentRouteConfig[] = footerAppIds.flatMap(
  (appId) =>
    footerAppTabIds[appId].map((tabId) => ({
      route: `/s/apps/${appId}/${tabId}`,
      section: "Footer Apps",
      key: `${appId}-${tabId}`,
    })),
);

const studentRoutes: StudentRouteConfig[] = [
  ...studentShellRoutes,
  ...studentFooterAppRoutes,
];

const studentApiEndpoints = [
  "/api/student/profile",
  "/api/student/profile/preferences",
  "/api/settings/appearance",
  "/api/notifications",
  "/api/user-preferences/student_notifications",
  "/api/student/today",
  "/api/student/courses",
  "/api/student/assignments",
  "/api/student/grades",
  "/api/student/attendance",
  "/api/student/health",
  "/api/student/transport",
  "/api/student/schedule",
  "/api/student/exams",
  "/api/student/exams/results",
  "/api/student/messages",
  "/api/student/announcements",
  "/api/student/library/books",
  "/api/student/library/transactions",
  "/api/student/help/categories",
  "/api/student/help/articles",
  "/api/student/support/tickets",
  "/api/student/ai-tutor/conversations",
  "/api/student/discussions",
  "/api/student/discussions/my-posts",
  "/api/student/content",
  "/api/student/content/recent",
  "/api/student/portfolio",
  "/api/student/standards",
  "/api/student/quizzes",
  "/api/student/quizzes/results",
  "/api/student/career",
  "/api/student/goals",
  "/api/student/collaborate/groups",
  "/api/student/collaborate/groups/available",
  "/api/student/transcript-requests",
  "/api/student/virtual-sessions",
  "/api/student/virtual-sessions/all",
  ...footerAppIds.map((appId) => `/api/student/apps/${appId}`),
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

function attachObservers(page: Page): StudentFlowObserver {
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
  response: StudentLoginResponse,
): StudentAuditSession {
  const token = response.token ?? response.data?.token;
  const refreshToken = response.refreshToken ?? response.data?.refreshToken ?? null;
  const user = response.user ?? response.data?.user ?? null;

  if (!token || !user) {
    throw new Error("Student login did not return a complete auth session");
  }

  if (user.role !== STUDENT_DEMO.role) {
    throw new Error(
      `Student login returned role ${user.role ?? "unknown"} instead of ${
        STUDENT_DEMO.role
      }`,
    );
  }

  return {
    token,
    refreshToken,
    user,
  };
}

async function seedStudentSession(
  context: BrowserContext,
  page: Page,
): Promise<StudentAuditSession> {
  const response = await page.request.post(`${BASE_URL}/api/auth/login`, {
    data: getDemoLoginCredentials("student"),
  });

  if (!response.ok()) {
    throw new Error(`Student login failed with status ${response.status()}`);
  }

  const session = createSessionFromLoginResponse(
    (await response.json()) as StudentLoginResponse,
  );

  await context.addInitScript((authSession: StudentAuditSession) => {
    localStorage.setItem("auth_token", authSession.token);
    if (authSession.refreshToken) {
      localStorage.setItem("refresh_token", authSession.refreshToken);
    }
    if (authSession.user) {
      localStorage.setItem("user", JSON.stringify(authSession.user));
    }
  }, session);

  await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
  await page.evaluate((authSession: StudentAuditSession) => {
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
  routeConfig: StudentRouteConfig,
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
          : "Student route audit failed unexpectedly";
    } finally {
      page.removeListener("console", consoleHandler);
      page.removeListener("pageerror", pageErrorHandler);
      page.removeListener("response", responseHandler);
      page.removeListener("requestfailed", requestFailedHandler);
      await page.close().catch((closeError: unknown) => {
        const message =
          closeError instanceof Error ? closeError.message : String(closeError);
        console.warn(`Failed to close student audit page: ${message}`);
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
    error: "Student route audit did not produce a result",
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
        : "Student browser flow failed unexpectedly";
  } finally {
    observers.detach();
    await page.close().catch((closeError: unknown) => {
      const message =
        closeError instanceof Error ? closeError.message : String(closeError);
      console.warn(`Failed to close student flow audit page: ${message}`);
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

function futureDateForAudit(): string {
  const date = new Date();
  const offset = 45 + (Date.now() % 300);
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
}

function cleanupStudentWriteFlowArtifacts(session: StudentAuditSession) {
  const userId = session.user?.id;
  const schoolId = session.user?.school_id;

  if (!userId || !schoolId) {
    return;
  }

  db.prepare(
    `DELETE FROM support_tickets
     WHERE user_id = ?
       AND school_id = ?
       AND subject LIKE 'Student Audit Ticket %'`,
  ).run(userId, schoolId);

  db.prepare(
    `DELETE FROM student_goals
     WHERE school_id = ?
       AND title LIKE 'Student Audit Goal %'`,
  ).run(schoolId);

  db.prepare(
    `DELETE FROM career_goals
     WHERE school_id = ?
       AND career_title LIKE 'Student Audit Career %'`,
  ).run(schoolId);

  db.prepare(
    `DELETE FROM portfolio_items
     WHERE school_id = ?
       AND title LIKE 'Student Audit Portfolio %'`,
  ).run(schoolId);

  db.prepare(
    `DELETE FROM discussion_posts
     WHERE school_id = ?
       AND student_id = ?
       AND parent_id IN (
         SELECT id
         FROM discussion_posts
         WHERE school_id = ?
           AND student_id = ?
           AND title LIKE 'Student Audit Discussion %'
       )`,
  ).run(schoolId, userId, schoolId, userId);

  db.prepare(
    `DELETE FROM discussion_posts
     WHERE school_id = ?
       AND student_id = ?
       AND title LIKE 'Student Audit Discussion %'`,
  ).run(schoolId, userId);

  db.prepare(
    `DELETE FROM enrollments
     WHERE school_id = ?
       AND course_id IN (
         SELECT id
         FROM courses
         WHERE school_id = ?
           AND name LIKE 'Student Audit Discussion Course %'
       )`,
  ).run(schoolId, schoolId);

  db.prepare(
    `DELETE FROM courses
     WHERE school_id = ?
       AND name LIKE 'Student Audit Discussion Course %'`,
  ).run(schoolId);

  db.prepare(
    `DELETE FROM chat_messages
     WHERE school_id = ?
       AND conversation_id IN (
         SELECT id
         FROM conversations
         WHERE user_id = ?
           AND school_id = ?
           AND title LIKE 'Student Audit Tutor Session %'
       )`,
  ).run(schoolId, userId, schoolId);

  db.prepare(
    `DELETE FROM conversations
     WHERE user_id = ?
       AND school_id = ?
       AND title LIKE 'Student Audit Tutor Session %'`,
  ).run(userId, schoolId);
}

function seedStudentDiscussionAuditCourse(session: StudentAuditSession) {
  const schoolId = session.user?.school_id;
  const email = session.user?.email;

  if (!schoolId || !email) {
    throw new Error("Student audit session is missing school or email.");
  }

  const student = db
    .prepare(
      `SELECT id
       FROM students
       WHERE email = ?
         AND school_id = ?
         AND status = 'active'
       LIMIT 1`,
    )
    .get(email, schoolId) as { id: string } | undefined;

  if (!student) {
    throw new Error("Student audit could not find an active student profile.");
  }

  const courseId = uuidv4();
  const enrollmentId = uuidv4();
  const courseCode = `STUDAUD-${courseId.slice(0, 8)}`;
  const courseName = `Student Audit Discussion Course ${courseId.slice(0, 8)}`;

  db.prepare(
    `INSERT INTO courses (
       id,
       name,
       code,
       teacher_id,
       description,
       credits,
       status,
       school_id
     ) VALUES (?, ?, ?, NULL, ?, 1, 'active', ?)`,
  ).run(
    courseId,
    courseName,
    courseCode,
    "Audit-only active course for the student discussion browser flow.",
    schoolId,
  );

  db.prepare(
    `INSERT INTO enrollments (
       id,
       student_id,
       course_id,
       enrollment_date,
       status,
       school_id
     ) VALUES (?, ?, ?, date('now'), 'active', ?)`,
  ).run(enrollmentId, student.id, courseId, schoolId);
}

async function runSupportTicketFlow(page: Page) {
  const subject = `Student Audit Ticket ${Date.now()}`;
  const updatedSubject = `${subject} Updated`;

  await page.goto(`${BASE_URL}/s/support/submit-ticket`, {
    waitUntil: "networkidle",
  });
  await page.locator("#student-support-subject").fill(subject);
  await page.locator("#student-support-category").selectOption("technical");
  await page.locator("#student-support-priority").selectOption("high");
  await page
    .locator("#student-support-message")
    .fill(
      "Created by the student browser audit to verify the real support-ticket create, edit, and delete flow.",
    );

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/student/support/tickets") &&
        response.request().method() === "POST" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    page.getByRole("button", { name: "Submit ticket" }).click(),
  ]);

  await page.getByText(subject).first().waitFor({
    state: "visible",
    timeout: 15000,
  });

  const ticketCard = page.locator("article").filter({ hasText: subject }).first();
  await ticketCard.getByRole("button", { name: "Edit ticket" }).click();
  await page
    .locator('input[id^="student-support-edit-subject-"]')
    .first()
    .fill(updatedSubject);
  await page
    .locator('textarea[id^="student-support-edit-message-"]')
    .first()
    .fill("Updated by the student browser audit to verify the real edit mutation.");

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/student/support/tickets/") &&
        response.request().method() === "PATCH" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    page.getByRole("button", { name: "Save" }).first().click(),
  ]);

  await page.getByText(updatedSubject).first().waitFor({
    state: "visible",
    timeout: 15000,
  });

  const updatedTicketCard = page
    .locator("article")
    .filter({ hasText: updatedSubject })
    .first();
  await updatedTicketCard.getByRole("button", { name: "Delete ticket" }).click();
  await page.getByRole("dialog").waitFor({ state: "visible", timeout: 10000 });

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/student/support/tickets/") &&
        response.request().method() === "DELETE" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    page
      .getByRole("dialog")
      .getByRole("button", { name: "Delete ticket" })
      .click(),
  ]);

  await page.getByText(updatedSubject).first().waitFor({
    state: "hidden",
    timeout: 15000,
  });
}

async function runGoalFlow(page: Page) {
  const title = `Student Audit Goal ${Date.now()}`;
  const updatedTitle = `${title} Updated`;

  await page.goto(`${BASE_URL}/s/goals/my-goals`, {
    waitUntil: "networkidle",
  });
  await page
    .getByRole("button", { name: /New goal|Create first goal/ })
    .first()
    .click();

  const createDialog = page.getByRole("dialog");
  await createDialog.waitFor({ state: "visible", timeout: 10000 });
  await createDialog.locator("input").first().fill(title);
  await createDialog
    .locator("textarea")
    .first()
    .fill("Created by the student browser audit.");
  await createDialog.locator('input[type="date"]').fill(futureDateForAudit());

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/student/goals") &&
        response.request().method() === "POST" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    createDialog.getByRole("button", { name: "Create" }).click(),
  ]);

  await page.getByRole("heading", { name: title }).waitFor({
    state: "visible",
    timeout: 15000,
  });

  const goalCard = page.locator("div").filter({ hasText: title }).first();
  await goalCard.getByRole("button", { name: "Edit goal" }).click();

  const editDialog = page.getByRole("dialog");
  await editDialog.waitFor({ state: "visible", timeout: 10000 });
  await editDialog.locator("input").first().fill(updatedTitle);
  await editDialog
    .locator("textarea")
    .first()
    .fill("Updated by the student browser audit.");

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/student/goals/") &&
        response.request().method() === "PUT" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    editDialog.getByRole("button", { name: "Save" }).click(),
  ]);

  await page.getByRole("heading", { name: updatedTitle }).waitFor({
    state: "visible",
    timeout: 15000,
  });

  const updatedGoalCard = page.locator("div").filter({ hasText: updatedTitle }).first();
  await updatedGoalCard.getByRole("button", { name: "Delete goal" }).click();
  await page.getByRole("dialog").waitFor({ state: "visible", timeout: 10000 });

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/student/goals/") &&
        response.request().method() === "DELETE" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    page
      .getByRole("dialog")
      .getByRole("button", { name: "Delete goal" })
      .click(),
  ]);

  await page.getByRole("heading", { name: updatedTitle }).waitFor({
    state: "hidden",
    timeout: 15000,
  });
}

async function runAiTutorConversationFlow(page: Page) {
  const title = `Student Audit Tutor Session ${Date.now()}`;
  const updatedTitle = `${title} Updated`;

  await page.goto(`${BASE_URL}/s/ai-tutor/chat`, {
    waitUntil: "networkidle",
  });

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/student/ai-tutor/conversations") &&
        response.request().method() === "POST" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    page.getByRole("button", { name: "New session" }).click(),
  ]);

  await page.getByRole("button", { name: "Rename session" }).first().click();
  const renameDialog = page.getByRole("dialog");
  await renameDialog.waitFor({ state: "visible", timeout: 10000 });
  await renameDialog.locator("#student-ai-tutor-session-title").fill(title);

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/student/ai-tutor/conversations/") &&
        response.request().method() === "PATCH" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    renameDialog.getByRole("button", { name: "Save title" }).click(),
  ]);

  await page.getByText(title).first().waitFor({
    state: "visible",
    timeout: 15000,
  });

  await page.goto(`${BASE_URL}/s/ai-tutor/history`, {
    waitUntil: "networkidle",
  });
  const sessionRow = page.locator("li").filter({ hasText: title }).first();
  await sessionRow.waitFor({ state: "visible", timeout: 15000 });
  await sessionRow.getByRole("button", { name: "Rename session" }).click();

  const historyRenameDialog = page.getByRole("dialog");
  await historyRenameDialog.waitFor({ state: "visible", timeout: 10000 });
  await historyRenameDialog
    .locator("#student-ai-tutor-session-title")
    .fill(updatedTitle);

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/student/ai-tutor/conversations/") &&
        response.request().method() === "PATCH" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    historyRenameDialog.getByRole("button", { name: "Save title" }).click(),
  ]);

  await page.getByText(updatedTitle).first().waitFor({
    state: "visible",
    timeout: 15000,
  });

  const updatedSessionRow = page
    .locator("li")
    .filter({ hasText: updatedTitle })
    .first();
  await updatedSessionRow.getByRole("button", { name: "Delete session" }).click();
  await page.getByRole("dialog").waitFor({ state: "visible", timeout: 10000 });

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/student/ai-tutor/conversations/") &&
        response.request().method() === "DELETE" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    page
      .getByRole("dialog")
      .getByRole("button", { name: "Delete session" })
      .click(),
  ]);

  await page.getByText(updatedTitle).first().waitFor({
    state: "hidden",
    timeout: 15000,
  });
}

async function runDiscussionFlow(page: Page) {
  const title = `Student Audit Discussion ${Date.now()}`;
  const updatedTitle = `${title} Updated`;
  const body =
    "Created by the student browser audit to verify discussion posting.";
  const updatedBody =
    "Updated by the student browser audit to verify discussion editing.";
  const replyBody =
    "Reply from the student browser audit to verify threaded replies.";

  await page.goto(`${BASE_URL}/s/discussions/all`, {
    waitUntil: "networkidle",
  });
  await page.getByRole("button", { name: "New post" }).click();

  const createDialog = page.getByRole("dialog");
  await createDialog.waitFor({ state: "visible", timeout: 10000 });
  await createDialog.locator("#discussion-title").fill(title);
  await createDialog.locator("#discussion-body").fill(body);

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/student/discussions") &&
        response.request().method() === "POST" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    createDialog.getByRole("button", { name: "Post" }).click(),
  ]);

  await page.getByRole("heading", { name: title, exact: true }).waitFor({
    state: "visible",
    timeout: 15000,
  });

  const discussionCard = page
    .getByRole("heading", { name: title, exact: true })
    .locator("xpath=ancestor::article[1]");
  await discussionCard.getByRole("button", { name: "Replies" }).click();
  await discussionCard.locator("textarea").first().fill(replyBody);

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/student/discussions/") &&
        response.url().endsWith("/reply") &&
        response.request().method() === "POST" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    discussionCard.getByRole("button", { name: "Reply" }).click(),
  ]);

  await discussionCard.getByText(replyBody).waitFor({
    state: "visible",
    timeout: 15000,
  });

  await page.goto(`${BASE_URL}/s/discussions/my-posts`, {
    waitUntil: "networkidle",
  });
  await page.getByRole("heading", { name: title, exact: true }).waitFor({
    state: "visible",
    timeout: 15000,
  });

  const myPostCard = page
    .getByRole("heading", { name: title, exact: true })
    .locator("xpath=ancestor::article[1]");
  await myPostCard.getByRole("button", { name: "Edit post" }).click();

  const editDialog = page.getByRole("dialog");
  await editDialog.waitFor({ state: "visible", timeout: 10000 });
  await editDialog.locator("#discussion-edit-title").fill(updatedTitle);
  await editDialog.locator("#discussion-edit-body").fill(updatedBody);

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/student/discussions/") &&
        response.request().method() === "PUT" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    editDialog.getByRole("button", { name: "Save changes" }).click(),
  ]);

  await page.getByRole("heading", { name: updatedTitle, exact: true }).waitFor({
    state: "visible",
    timeout: 15000,
  });

  const updatedPostCard = page
    .getByRole("heading", { name: updatedTitle, exact: true })
    .locator("xpath=ancestor::article[1]");
  await updatedPostCard.getByRole("button", { name: "Delete post" }).click();
  await page.getByRole("dialog").waitFor({ state: "visible", timeout: 10000 });

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/student/discussions/") &&
        response.request().method() === "DELETE" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    page.getByRole("dialog").getByRole("button", { name: "Delete post" }).click(),
  ]);

  await page.getByRole("heading", { name: updatedTitle, exact: true }).waitFor({
    state: "hidden",
    timeout: 15000,
  });
}

async function runCareerFlow(page: Page) {
  const title = `Student Audit Career ${Date.now()}`;
  const updatedTitle = `${title} Updated`;

  await page.goto(`${BASE_URL}/s/career/explore`, {
    waitUntil: "networkidle",
  });
  await page.getByRole("button", { name: "Add goal" }).first().click();

  const createDialog = page.getByRole("dialog");
  await createDialog.waitFor({ state: "visible", timeout: 10000 });
  await createDialog.locator("input").nth(0).fill(title);
  await createDialog
    .locator("textarea")
    .nth(0)
    .fill("Created by the student browser audit to verify career planning.");
  await createDialog
    .locator("textarea")
    .nth(1)
    .fill("Interview a mentor\nReview course options");
  await createDialog.locator("input").nth(1).fill("2032");
  await createDialog.locator("select").selectOption("exploring");

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/student/career") &&
        response.request().method() === "POST" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    createDialog.getByRole("button", { name: "Create" }).click(),
  ]);

  await page.getByRole("heading", { name: title, exact: true }).waitFor({
    state: "visible",
    timeout: 15000,
  });

  const goalCard = page
    .locator("div")
    .filter({
      has: page.getByRole("heading", { name: title, exact: true }),
    })
    .filter({
      has: page.getByRole("button", { name: "Edit career goal" }),
    })
    .first();
  await goalCard.getByRole("button", { name: "Edit career goal" }).click();

  const editDialog = page.getByRole("dialog");
  await editDialog.waitFor({ state: "visible", timeout: 10000 });
  await editDialog.locator("input").nth(0).fill(updatedTitle);
  await editDialog
    .locator("textarea")
    .nth(0)
    .fill("Updated by the student browser audit to verify career editing.");
  await editDialog
    .locator("textarea")
    .nth(1)
    .fill("Compare programs\nBuild a portfolio");
  await editDialog.locator("input").nth(1).fill("2033");
  await editDialog.locator("select").selectOption("planning");

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/student/career/") &&
        response.request().method() === "PUT" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    editDialog.getByRole("button", { name: "Save" }).click(),
  ]);

  await page.getByRole("heading", { name: updatedTitle, exact: true }).waitFor({
    state: "visible",
    timeout: 15000,
  });

  await page.goto(`${BASE_URL}/s/career/tracker`, {
    waitUntil: "networkidle",
  });
  const trackerGoal = page.locator("article").filter({ hasText: updatedTitle }).first();
  await trackerGoal.waitFor({ state: "visible", timeout: 15000 });

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/student/career/") &&
        response.request().method() === "PUT" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    trackerGoal.getByRole("button", { name: "Move to Active" }).click(),
  ]);

  await page.goto(`${BASE_URL}/s/career/explore`, {
    waitUntil: "networkidle",
  });
  await page.getByRole("heading", { name: updatedTitle, exact: true }).waitFor({
    state: "visible",
    timeout: 15000,
  });

  const updatedGoalCard = page
    .locator("div")
    .filter({
      has: page.getByRole("heading", { name: updatedTitle, exact: true }),
    })
    .filter({
      has: page.getByRole("button", { name: "Delete career goal" }),
    })
    .first();
  await updatedGoalCard
    .getByRole("button", { name: "Delete career goal" })
    .click();
  await page.getByRole("dialog").waitFor({ state: "visible", timeout: 10000 });

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/student/career/") &&
        response.request().method() === "DELETE" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    page.getByRole("dialog").getByRole("button", { name: "Delete goal" }).click(),
  ]);

  await page.getByRole("heading", { name: updatedTitle, exact: true }).waitFor({
    state: "hidden",
    timeout: 15000,
  });
}

async function runPortfolioFlow(page: Page) {
  const title = `Student Audit Portfolio ${Date.now()}`;
  const updatedTitle = `${title} Updated`;
  const fileUrl = "https://example.com/student-audit-portfolio";

  await page.goto(`${BASE_URL}/s/portfolio/my-work`, {
    waitUntil: "networkidle",
  });
  await page.getByRole("button", { name: "Add item" }).first().click();

  const createDialog = page.getByRole("dialog");
  await createDialog.waitFor({ state: "visible", timeout: 10000 });
  await createDialog.locator("input").nth(0).fill(title);
  await createDialog.locator("select").selectOption("project");
  await createDialog
    .locator("textarea")
    .fill("Created by the student browser audit to verify portfolio creation.");
  await createDialog.locator("input").nth(1).fill(fileUrl);
  await createDialog.locator('input[type="date"]').fill(futureDateForAudit());

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/student/portfolio") &&
        response.request().method() === "POST" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    createDialog.getByRole("button", { name: "Add portfolio item" }).click(),
  ]);

  await page.getByRole("heading", { name: title, exact: true }).waitFor({
    state: "visible",
    timeout: 15000,
  });

  const itemCard = page
    .locator("div")
    .filter({
      has: page.getByRole("heading", { name: title, exact: true }),
    })
    .filter({
      has: page.getByRole("button", { name: "Edit item" }),
    })
    .first();
  await itemCard.getByRole("button", { name: "Edit item" }).click();

  const editDialog = page.getByRole("dialog");
  await editDialog.waitFor({ state: "visible", timeout: 10000 });
  await editDialog.locator("input").nth(0).fill(updatedTitle);
  await editDialog.locator("select").selectOption("certificate");
  await editDialog
    .locator("textarea")
    .fill("Updated by the student browser audit to verify portfolio editing.");

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/student/portfolio/") &&
        response.request().method() === "PUT" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    editDialog.getByRole("button", { name: "Save" }).click(),
  ]);

  await page.getByRole("heading", { name: updatedTitle, exact: true }).waitFor({
    state: "visible",
    timeout: 15000,
  });

  const updatedItemCard = page
    .locator("div")
    .filter({
      has: page.getByRole("heading", { name: updatedTitle, exact: true }),
    })
    .filter({
      has: page.getByRole("button", { name: "Delete item" }),
    })
    .first();
  await updatedItemCard.getByRole("button", { name: "Delete item" }).click();
  await page.getByRole("dialog").waitFor({ state: "visible", timeout: 10000 });

  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/student/portfolio/") &&
        response.request().method() === "DELETE" &&
        response.status() < 400,
      { timeout: 45000 },
    ),
    page.getByRole("dialog").getByRole("button", { name: "Delete item" }).click(),
  ]);

  await page.getByRole("heading", { name: updatedTitle, exact: true }).waitFor({
    state: "hidden",
    timeout: 15000,
  });
}

async function auditApiEndpoint(
  page: Page,
  session: StudentAuditSession,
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

async function runStudentAudit(browser: Browser) {
  const context = await browser.newContext({
    viewport: { width: 1600, height: 1000 },
  });
  const page = await context.newPage();
  const session = await seedStudentSession(context, page);
  const results: RouteAuditResult[] = [];

  for (const routeConfig of studentRoutes) {
    const result = await auditRoute(context, routeConfig);
    results.push(result);
    printResult(result);
  }

  console.log("\n============================================================");
  console.log("                 STUDENT API DIRECT CHECKS");
  console.log("============================================================");

  for (const endpoint of studentApiEndpoints) {
    const result = await auditApiEndpoint(page, session, endpoint);
    results.push(result);
    printResult(result);
  }

  console.log("\n============================================================");
  console.log("                    STUDENT WRITE FLOWS");
  console.log("============================================================");

  cleanupStudentWriteFlowArtifacts(session);
  seedStudentDiscussionAuditCourse(session);

  let flowResults: RouteAuditResult[] = [];
  try {
    flowResults = [
      await auditFlow(
        context,
        "support-ticket-create-edit-delete",
        runSupportTicketFlow,
      ),
      await auditFlow(context, "goal-create-edit-delete", runGoalFlow),
      await auditFlow(
        context,
        "ai-tutor-conversation-create-rename-delete",
        runAiTutorConversationFlow,
      ),
      await auditFlow(
        context,
        "discussion-create-reply-edit-delete",
        runDiscussionFlow,
      ),
      await auditFlow(
        context,
        "portfolio-create-edit-delete",
        runPortfolioFlow,
      ),
      await auditFlow(
        context,
        "career-create-edit-status-delete",
        runCareerFlow,
      ),
    ];
  } finally {
    cleanupStudentWriteFlowArtifacts(session);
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

  try {
    console.log("============================================================");
    console.log("                STUDENT BROWSER ROUTE AUDIT");
    console.log("============================================================");
    console.log(`Routes: ${studentRoutes.length}`);
    console.log(`API direct checks: ${studentApiEndpoints.length}\n`);

    const results = await runStudentAudit(browser);
    const failures = results.filter((result) => result.status === "fail");

    console.log("\n============================================================");
    console.log("                    STUDENT AUDIT SUMMARY");
    console.log("============================================================");
    console.log(`Total:  ${results.length}`);
    console.log(`Pass:   ${results.length - failures.length}`);
    console.log(`Fail:   ${failures.length}`);

    if (failures.length > 0) {
      console.log("\nFAILED STUDENT ROUTES OR ENDPOINTS:");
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
    error instanceof Error ? error.message : "Student browser audit failed",
  );
  process.exit(1);
});
