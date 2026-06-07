import { describe, expect, it } from "vitest";
import { adminHeaderButtonsConfig } from "../src/App";
import { getCommandItemsForRole } from "../src/components/CommandPalette";
import { adminPageToPathMap } from "../src/lib/admin-module-navigation";
import { individualHeaderButtonsConfig } from "../src/pages/individual/IndividualApp";
import { parentHeaderButtonsConfig } from "../src/pages/parent/ParentApp";
import { providerHeaderButtonsConfig } from "../src/pages/provider/ProviderApp";
import { studentHeaderButtonsConfig } from "../src/pages/student/StudentApp";
import { teacherHeaderButtonsConfig } from "../src/pages/teacher/TeacherApp";
import { footerAppIds, footerAppTabIds } from "../src/types/footer-apps";

const footerRoutePrefixes = {
  admin: "/admin",
  individual: "/i",
  provider: "/pv",
  student: "/s",
  teacher: "/t",
} as const;

function buildFooterAppPaths(prefix: string) {
  return footerAppIds.flatMap((appId) =>
    footerAppTabIds[appId].map((tabId) => `${prefix}/apps/${appId}/${tabId}`),
  );
}

function buildSchoolAdminShellPaths() {
  return schoolAdminShellPages.flatMap((page) =>
    adminHeaderButtonsConfig[page].map(
      (tab) => `/${adminPageToPathMap[page]}/${tab.key}`,
    ),
  );
}

const individualFooterAppPaths = buildFooterAppPaths(
  footerRoutePrefixes.individual,
);
const studentFooterAppPaths = buildFooterAppPaths(footerRoutePrefixes.student);
type SchoolAdminShellPage = Exclude<
  keyof typeof adminHeaderButtonsConfig,
  "SaaS Admin"
>;

function isSchoolAdminShellPage(page: string): page is SchoolAdminShellPage {
  return page in adminHeaderButtonsConfig && page !== "SaaS Admin";
}

const schoolAdminShellPages = Object.keys(adminHeaderButtonsConfig).filter(
  isSchoolAdminShellPage,
);
const parentShellRouteBaseByPage = {
  Dashboard: "dashboard",
  "My Children": "my-children",
  Grades: "grades",
  Attendance: "attendance",
  Assignments: "assignments",
  Exams: "exams",
  Messages: "messages",
  Fees: "fees",
  Announcements: "announcements",
  Profile: "profile",
  Support: "support",
  "Safe Arrival": "safe-arrival",
  Conferences: "conferences",
  Forms: "forms",
  Volunteers: "volunteers",
  Transport: "transport",
  Compare: "compare",
  "AI Assistant": "ai-assistant",
} satisfies Record<keyof typeof parentHeaderButtonsConfig, string>;
const studentShellRouteBaseByPage = {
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
} satisfies Record<keyof typeof studentHeaderButtonsConfig, string>;
const teacherShellRouteBaseByPage = {
  Today: "today",
  "My Classes": "my-classes",
  Attendance: "attendance",
  Health: "health",
  Transport: "transport",
  Lessons: "lessons",
  Assignments: "assignments",
  Gradebook: "gradebook",
  Exams: "exams",
  Messages: "messages",
  Announce: "announce",
  Behavior: "behavior",
  Meetings: "meetings",
  Reports: "reports",
  "Concierge AI": "concierge",
  Profile: "profile",
  Support: "support",
  Portfolios: "portfolios",
  Polls: "polls",
  Seating: "seating",
} satisfies Record<keyof typeof teacherHeaderButtonsConfig, string>;
const providerShellRouteBaseByPage = {
  Overview: "overview",
  Schools: "schools",
  Clients: "clients",
  Billing: "billing",
  Growth: "growth",
  Analytics: "analytics",
  Broadcasts: "broadcasts",
  Support: "support",
  Compliance: "compliance",
  Marketplace: "marketplace",
  Settings: "settings",
} satisfies Record<keyof typeof providerHeaderButtonsConfig, string>;
const individualShellRouteBaseByPage = {
  Home: "home",
  Documents: "documents",
  "AI Assistant": "assistant",
  Billing: "billing",
  Support: "support",
  Account: "account",
  Finance: "finance",
} satisfies Record<keyof typeof individualHeaderButtonsConfig, string>;

function buildIndividualShellPaths() {
  return Object.entries(individualShellRouteBaseByPage).flatMap(
    ([page, routeBase]) =>
      individualHeaderButtonsConfig[
        page as keyof typeof individualHeaderButtonsConfig
      ].map((tab) => `/i/${routeBase}/${tab.key}`),
  );
}

function buildStudentShellPaths() {
  return Object.entries(studentShellRouteBaseByPage).flatMap(
    ([page, routeBase]) =>
      studentHeaderButtonsConfig[
        page as keyof typeof studentHeaderButtonsConfig
      ].map((tab) => `/s/${routeBase}/${tab.key}`),
  );
}

function buildParentShellPaths() {
  return Object.entries(parentShellRouteBaseByPage).flatMap(
    ([page, routeBase]) =>
      parentHeaderButtonsConfig[
        page as keyof typeof parentHeaderButtonsConfig
      ].map((tab) => `/p/${routeBase}/${tab.key}`),
  );
}

function buildTeacherShellPaths() {
  return Object.entries(teacherShellRouteBaseByPage).flatMap(
    ([page, routeBase]) =>
      teacherHeaderButtonsConfig[
        page as keyof typeof teacherHeaderButtonsConfig
      ].map((tab) => `/t/${routeBase}/${tab.key}`),
  );
}

function buildProviderShellPaths() {
  return Object.entries(providerShellRouteBaseByPage).flatMap(
    ([page, routeBase]) =>
      providerHeaderButtonsConfig[
        page as keyof typeof providerHeaderButtonsConfig
      ].map((tab) => `/pv/${routeBase}/${tab.key}`),
  );
}

describe("CommandPalette role routes", () => {
  it("exposes every route-backed Individual footer app tab", () => {
    const individualPaths = getCommandItemsForRole("individual").map(
      (command) => command.path,
    );

    expect(individualPaths).toEqual(
      expect.arrayContaining(individualFooterAppPaths),
    );
  });

  it("keeps Individual footer app commands aligned with the shared tab contract", () => {
    const footerCommandPaths = getCommandItemsForRole("individual")
      .map((command) => command.path)
      .filter((path) => path.startsWith("/i/apps/"));

    expect([...footerCommandPaths].sort()).toEqual(
      [...individualFooterAppPaths].sort(),
    );
    expect(new Set(footerCommandPaths).size).toBe(footerCommandPaths.length);
  });

  it("keeps Individual core commands aligned with the real individual shell routes", () => {
    const individualCommands = getCommandItemsForRole("individual");
    const individualPaths = individualCommands.map((command) => command.path);

    expect(individualPaths).toEqual(
      expect.arrayContaining(buildIndividualShellPaths()),
    );
    expect(new Set(individualCommands.map((command) => command.id)).size).toBe(
      individualCommands.length,
    );
    expect(new Set(individualPaths).size).toBe(individualPaths.length);
    expect(individualPaths).not.toEqual(
      expect.arrayContaining([
        "/i/dashboard/overview",
        "/i/ai/chat",
        "/i/profile/info",
        "/i/documents/files",
      ]),
    );
  });

  it("does not leak Individual app commands into provider commands", () => {
    const providerPaths = getCommandItemsForRole("provider").map(
      (command) => command.path,
    );

    expect(
      providerPaths.some((path) => path.startsWith("/i/apps/")),
    ).toBe(false);
  });

  it("keeps school Admin commands aligned with the real admin shell routes", () => {
    const expectedAdminShellPaths = buildSchoolAdminShellPaths();
    const adminCommands = getCommandItemsForRole("admin");
    const adminPaths = adminCommands.map((command) => command.path);
    const staffPaths = getCommandItemsForRole("staff").map(
      (command) => command.path,
    );

    expect(adminPaths).toEqual(
      expect.arrayContaining(expectedAdminShellPaths),
    );
    expect(staffPaths).toEqual(
      expect.arrayContaining(expectedAdminShellPaths),
    );
    expect(new Set(adminCommands.map((command) => command.id)).size).toBe(
      adminCommands.length,
    );
    expect(new Set(adminPaths).size).toBe(adminPaths.length);
    expect(adminPaths.some((path) => path.startsWith("/saas/"))).toBe(false);
  });

  it("keeps Provider commands aligned with the real provider shell routes", () => {
    const providerCommands = getCommandItemsForRole("provider");
    const providerPaths = providerCommands.map((command) => command.path);

    expect(providerPaths).toEqual(
      expect.arrayContaining(buildProviderShellPaths()),
    );
    expect(new Set(providerCommands.map((command) => command.id)).size).toBe(
      providerCommands.length,
    );
    expect(new Set(providerPaths).size).toBe(providerPaths.length);
  });

  it("keeps Student core commands aligned with the real student shell routes", () => {
    const studentCommands = getCommandItemsForRole("student");
    const studentPaths = studentCommands.map((command) => command.path);

    expect(studentPaths).toEqual(
      expect.arrayContaining(buildStudentShellPaths()),
    );
    expect(new Set(studentCommands.map((command) => command.id)).size).toBe(
      studentCommands.length,
    );
    expect(new Set(studentPaths).size).toBe(studentPaths.length);
    expect(studentPaths).not.toEqual(
      expect.arrayContaining([
        "/s/today/overview",
        "/s/courses/enrolled",
        "/s/library/catalog",
        "/s/profile/info",
      ]),
    );
  });

  it("keeps Student footer app commands aligned with the shared tab contract", () => {
    const footerCommandPaths = getCommandItemsForRole("student")
      .map((command) => command.path)
      .filter((path) => path.startsWith("/s/apps/"));

    expect([...footerCommandPaths].sort()).toEqual(
      [...studentFooterAppPaths].sort(),
    );
    expect(new Set(footerCommandPaths).size).toBe(footerCommandPaths.length);
  });

  it("does not leak Individual app commands into student commands", () => {
    const studentPaths = getCommandItemsForRole("student").map(
      (command) => command.path,
    );

    expect(studentPaths.some((path) => path.startsWith("/i/apps/"))).toBe(
      false,
    );
  });

  it("keeps Parent commands aligned with the real parent shell routes", () => {
    const parentCommands = getCommandItemsForRole("parent");
    const parentPaths = parentCommands.map((command) => command.path);

    expect(parentPaths).toEqual(
      expect.arrayContaining(buildParentShellPaths()),
    );
    expect(new Set(parentCommands.map((command) => command.id)).size).toBe(
      parentCommands.length,
    );
    expect(new Set(parentPaths).size).toBe(parentPaths.length);
    expect(parentPaths).not.toEqual(
      expect.arrayContaining([
        "/p/profile/info",
        "/p/transport/routes",
        "/p/assignments/assignments",
      ]),
    );
  });

  it("keeps Teacher core commands aligned with the real teacher shell routes", () => {
    const teacherCommands = getCommandItemsForRole("teacher");
    const teacherPaths = teacherCommands.map((command) => command.path);

    expect(teacherPaths).toEqual(
      expect.arrayContaining(buildTeacherShellPaths()),
    );
    expect(new Set(teacherCommands.map((command) => command.id)).size).toBe(
      teacherCommands.length,
    );
    expect(new Set(teacherPaths).size).toBe(teacherPaths.length);
    expect(teacherPaths).not.toEqual(
      expect.arrayContaining([
        "/t/today/overview",
        "/t/my-classes/overview",
        "/t/assignments/overview",
        "/t/students/roster",
        "/t/reports/overview",
        "/t/exams/list",
        "/t/announcements/feed",
        "/t/profile/info",
      ]),
    );
  });

  it("uses role-specific footer app prefixes for every route-backed workspace role", () => {
    const rolePrefixes = [
      ["admin", footerRoutePrefixes.admin],
      ["provider", footerRoutePrefixes.provider],
      ["teacher", footerRoutePrefixes.teacher],
      ["student", footerRoutePrefixes.student],
    ] as const;

    for (const [role, prefix] of rolePrefixes) {
      const footerCommandPaths = getCommandItemsForRole(role)
        .map((command) => command.path)
        .filter((path) => path.includes("/apps/"));

      expect([...footerCommandPaths].sort()).toEqual(
        [...buildFooterAppPaths(prefix)].sort(),
      );
    }
  });
});
