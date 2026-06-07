import type { ModuleConfig, PlatformModuleKey } from "../../shared/modules";

export const adminPageToPathMap = {
  Dashboard: "dashboard",
  "Platform Core": "platform",
  Finance: "finance",
  "HR & Staff": "hr",
  Admissions: "admissions",
  "Student Portal": "student",
  "Teacher Cockpit": "teacher",
  Credentials: "credentials",
  "Activity Logs": "logs",
  Settings: "settings",
  "Concierge AI": "ai",
  "School Life": "school-life",
  "Academic Years": "academic-years",
  Hostel: "hostel",
  "SaaS Admin": "saas",
  Analytics: "analytics",
} as const;

export type AdminPageLabel = keyof typeof adminPageToPathMap;

export type AdminHeaderKeyMap = Partial<
  Record<AdminPageLabel, readonly string[]>
>;

export type AdminModuleState =
  | { status: "pending" }
  | { status: "ready"; disabledKeys: ReadonlySet<PlatformModuleKey> };

const adminPageLabels = new Set<string>(Object.keys(adminPageToPathMap));

const pageModuleKeys: Partial<
  Record<AdminPageLabel, readonly PlatformModuleKey[]>
> = {
  Finance: ["finance"],
  "HR & Staff": ["hr"],
  Admissions: ["admissions"],
  "Student Portal": ["student_portal"],
  "Teacher Cockpit": ["teacher"],
  Credentials: ["credentials"],
  "Concierge AI": ["concierge_ai"],
  Hostel: ["hostel"],
  Analytics: ["analytics"],
};

const subpageModuleKeys: Partial<
  Record<AdminPageLabel, Readonly<Record<string, PlatformModuleKey>>>
> = {
  "Platform Core": {
    announcements: "notifications",
    media: "assets",
    transportation: "transport",
    forms: "custom_forms",
    alumni: "alumni",
    "id-cards": "id_cards",
    assets: "assets",
  },
  Finance: {
    budget: "finance",
    invoices: "finance",
    payroll: "finance",
    reports: "finance",
    "fee-structures": "finance",
    fundraising: "finance",
    payments: "finance",
  },
  "HR & Staff": {
    directory: "hr",
    attendance: "hr",
    leave: "hr",
    recruitment: "hr",
    "professional-dev": "hr",
    reviews: "hr",
  },
  Admissions: {
    pipeline: "admissions",
    process: "admissions",
    enroll: "admissions",
    "enrollment-funnel": "admissions",
  },
  "Student Portal": {
    learning: "student_portal",
    growth: "student_portal",
    "at-risk": "student_portal",
    iep: "student_portal",
    medical: "student_portal",
  },
  "Teacher Cockpit": {
    classes: "teacher",
    assignments: "teacher",
    grading: "teacher",
    messages: "teacher",
    timetable: "teacher",
  },
  Credentials: {
    certificates: "credentials",
    verification: "credentials",
    badges: "credentials",
    approvals: "credentials",
  },
  Settings: {
    notifications: "notifications",
    webhooks: "webhooks",
  },
  "School Life": {
    "daily-life": "school_life",
    strategic: "strategic",
    exams: "exams",
    library: "library",
    collaboration: "school_life",
    substitutes: "school_life",
  },
  Hostel: {
    rooms: "hostel",
    allocations: "hostel",
  },
  Analytics: {
    overview: "analytics",
    finance: "analytics",
    students: "analytics",
    staff: "analytics",
    academic: "analytics",
  },
};

export function isAdminPageLabel(value: string): value is AdminPageLabel {
  return adminPageLabels.has(value);
}

export function resolveAdminPageFromPath(pathname: string): AdminPageLabel {
  const segment = pathname.split("/").filter(Boolean)[0];
  const entry = Object.entries(adminPageToPathMap).find(
    ([, path]) => path === segment,
  );
  const label = entry?.[0];
  return label && isAdminPageLabel(label) ? label : "Dashboard";
}

export function createAdminModuleState(
  modules: readonly Pick<ModuleConfig, "key" | "is_enabled">[] | undefined,
  isReady: boolean,
): AdminModuleState {
  if (!isReady || !modules) {
    return { status: "pending" };
  }

  return {
    status: "ready",
    disabledKeys: new Set(
      modules
        .filter((module) => !module.is_enabled)
        .map((module) => module.key),
    ),
  };
}

export function isAdminModuleEnabled(
  state: AdminModuleState,
  key: PlatformModuleKey,
): boolean {
  return state.status === "pending" || !state.disabledKeys.has(key);
}

export function isAdminSubpageVisible(
  pageLabel: AdminPageLabel,
  subpageKey: string,
  state: AdminModuleState,
): boolean {
  const moduleKey = subpageModuleKeys[pageLabel]?.[subpageKey];
  return moduleKey ? isAdminModuleEnabled(state, moduleKey) : true;
}

export function getVisibleAdminSubpageKeys(
  pageLabel: AdminPageLabel,
  subpageKeys: readonly string[] | undefined,
  state: AdminModuleState,
): string[] {
  return (subpageKeys ?? []).filter((subpageKey) =>
    isAdminSubpageVisible(pageLabel, subpageKey, state),
  );
}

export function isAdminPageVisible(
  pageLabel: AdminPageLabel,
  headerKeysByPage: AdminHeaderKeyMap,
  state: AdminModuleState,
): boolean {
  if (pageLabel === "Settings" || pageLabel === "Dashboard") {
    return true;
  }

  const moduleKeys = pageModuleKeys[pageLabel];
  if (
    moduleKeys &&
    !moduleKeys.some((moduleKey) => isAdminModuleEnabled(state, moduleKey))
  ) {
    return false;
  }

  const headerKeys = headerKeysByPage[pageLabel];
  return getVisibleAdminSubpageKeys(pageLabel, headerKeys, state).length > 0;
}

export function isAdminPathEnabled(
  pathname: string,
  headerKeysByPage: AdminHeaderKeyMap,
  state: AdminModuleState,
): boolean {
  const pageLabel = resolveAdminPageFromPath(pathname);
  if (!isAdminPageVisible(pageLabel, headerKeysByPage, state)) {
    return false;
  }

  const [, subpageKey] = pathname.split("/").filter(Boolean);
  if (!subpageKey) {
    return true;
  }

  return isAdminSubpageVisible(pageLabel, subpageKey, state);
}

export function getFirstVisibleAdminRoute(
  headerKeysByPage: AdminHeaderKeyMap,
  state: AdminModuleState,
  preferredPage?: AdminPageLabel,
): string {
  const orderedPages = Object.keys(adminPageToPathMap).filter(isAdminPageLabel);
  const pages = preferredPage
    ? [
        preferredPage,
        ...orderedPages.filter((pageLabel) => pageLabel !== preferredPage),
      ]
    : orderedPages;

  const firstVisiblePage =
    pages.find((pageLabel) =>
      isAdminPageVisible(pageLabel, headerKeysByPage, state),
    ) ?? "Dashboard";
  const firstVisibleSubpage = getVisibleAdminSubpageKeys(
    firstVisiblePage,
    headerKeysByPage[firstVisiblePage],
    state,
  )[0];

  return `/${adminPageToPathMap[firstVisiblePage]}${
    firstVisibleSubpage ? `/${firstVisibleSubpage}` : ""
  }`;
}
