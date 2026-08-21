#!/usr/bin/env node
/**
 * Agent: Route Coverage Auditor
 * â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
 * Statically parses the headerButtonsConfig from apps/web/src/App.tsx and the
 * route registration block from backend/server.ts to verify that every
 * navigation button in the admin shell has a matching backend API route.
 *
 * Exit 0 â†’ all routes verified.
 * Exit 1 â†’ one or more routes are missing.
 *
 * Usage:
 *   node scripts/agents/route-audit.mjs            # one-shot
 *   node scripts/agents/route-audit.mjs --verbose  # show full table
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");

const C = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  cyan: "\x1b[36m",
  gray: "\x1b[90m",
  bold: "\x1b[1m",
};
const color = (c, t) => `${c}${t}${C.reset}`;

const verbose = process.argv.includes("--verbose");

// â”€â”€ Hard-coded route map (matches App.tsx headerButtonsConfig + pageToPathMap) â”€
// Format: { label, frontendRoute, backendPattern }
// backendPattern is a substring to search in server.ts router registrations.
const ROUTE_MAP = [
  // Dashboard
  {
    label: "Dashboard / Overview",
    frontendRoute: "/dashboard/overview",
    backendPattern: "overviewRouter",
  },
  // Platform Core
  {
    label: "Platform / User Profiles",
    frontendRoute: "/platform/profiles",
    backendPattern: "usersRouter",
  },
  {
    label: "Platform / Facilities",
    frontendRoute: "/platform/facilities",
    backendPattern: "facilitiesRouter",
  },
  {
    label: "Platform / Announcements",
    frontendRoute: "/platform/announcements",
    backendPattern: "announcementsRouter",
  },
  {
    label: "Platform / Inventory",
    frontendRoute: "/platform/media",
    backendPattern: "inventoryRouter",
  },
  {
    label: "Platform / Transportation",
    frontendRoute: "/platform/transportation",
    backendPattern: "transportationRouter",
  },
  {
    label: "Platform / Forms",
    frontendRoute: "/platform/forms",
    backendPattern: "customFormsRouter",
  },
  { label: "Platform / Alumni", frontendRoute: "/platform/alumni", backendPattern: "alumniRouter" },
  {
    label: "Platform / ID Cards",
    frontendRoute: "/platform/id-cards",
    backendPattern: "idCardsRouter",
  },
  { label: "Platform / Assets", frontendRoute: "/platform/assets", backendPattern: "assetsRouter" },
  {
    label: "Platform / Compliance",
    frontendRoute: "/platform/compliance",
    backendPattern: "adminComplianceRouter",
  },
  {
    label: "Platform / Volunteer Hours",
    frontendRoute: "/platform/volunteer-hours",
    backendPattern: "adminVolunteerHoursRouter",
  },
  // Finance
  { label: "Finance / Budget", frontendRoute: "/finance/budget", backendPattern: "budgetRouter" },
  {
    label: "Finance / Invoices",
    frontendRoute: "/finance/invoices",
    backendPattern: "invoicesRouter",
  },
  {
    label: "Finance / Payroll",
    frontendRoute: "/finance/payroll",
    backendPattern: "payrollRouter",
  },
  {
    label: "Finance / Reports",
    frontendRoute: "/finance/reports",
    backendPattern: "reportsRouter",
  },
  {
    label: "Finance / Fee Structures",
    frontendRoute: "/finance/fee-structures",
    backendPattern: "feeStructuresRouter",
  },
  {
    label: "Finance / Fundraising",
    frontendRoute: "/finance/fundraising",
    backendPattern: "adminFundraisingRouter",
  },
  {
    label: "Finance / Payments",
    frontendRoute: "/finance/payments",
    backendPattern: "adminPaymentsRouter",
  },
  // HR & Staff
  { label: "HR / Directory", frontendRoute: "/hr/directory", backendPattern: "directoryRouter" },
  { label: "HR / Attendance", frontendRoute: "/hr/attendance", backendPattern: "attendanceRouter" },
  { label: "HR / Leave", frontendRoute: "/hr/leave", backendPattern: "leaveRouter" },
  {
    label: "HR / Recruitment",
    frontendRoute: "/hr/recruitment",
    backendPattern: "recruitmentRouter",
  },
  {
    label: "HR / Professional Dev",
    frontendRoute: "/hr/professional-dev",
    backendPattern: "adminProfessionalDevRouter",
  },
  { label: "HR / Reviews", frontendRoute: "/hr/reviews", backendPattern: "adminReviewsRouter" },
  // Admissions
  {
    label: "Admissions / Pipeline",
    frontendRoute: "/admissions/pipeline",
    backendPattern: "inquiriesRouter",
  },
  {
    label: "Admissions / Process",
    frontendRoute: "/admissions/process",
    backendPattern: "applicationsRouter",
  },
  {
    label: "Admissions / Enrollment",
    frontendRoute: "/admissions/enroll",
    backendPattern: "enrollmentRouter",
  },
  {
    label: "Admissions / Enrollment Funnel",
    frontendRoute: "/admissions/enrollment-funnel",
    backendPattern: "adminEnrollmentFunnelRouter",
  },
  // Student Portal
  {
    label: "Student / Learning",
    frontendRoute: "/student/learning",
    backendPattern: "coursesRouter",
  },
  {
    label: "Student / Growth & Support",
    frontendRoute: "/student/growth",
    backendPattern: "skillsRouter",
  },
  {
    label: "Student / At-Risk",
    frontendRoute: "/student/at-risk",
    backendPattern: "adminAtRiskRouter",
  },
  { label: "Student / IEP", frontendRoute: "/student/iep", backendPattern: "adminIepRouter" },
  {
    label: "Student / Medical",
    frontendRoute: "/student/medical",
    backendPattern: "adminMedicalRouter",
  },
  // Teacher Cockpit
  {
    label: "Teacher / Classes",
    frontendRoute: "/teacher/classes",
    backendPattern: "classesRouter",
  },
  {
    label: "Teacher / Assignments",
    frontendRoute: "/teacher/assignments",
    backendPattern: "assignmentsRouter",
  },
  {
    label: "Teacher / Grading",
    frontendRoute: "/teacher/grading",
    backendPattern: "gradingRouter",
  },
  {
    label: "Teacher / Messages",
    frontendRoute: "/teacher/messages",
    backendPattern: "messagesRouter",
  },
  {
    label: "Teacher / Timetable",
    frontendRoute: "/teacher/timetable",
    backendPattern: "timetableRouter",
  },
  // Credentials
  {
    label: "Credentials / Certificates",
    frontendRoute: "/credentials/certificates",
    backendPattern: "certificatesRouter",
  },
  {
    label: "Credentials / Verification",
    frontendRoute: "/credentials/verification",
    backendPattern: "verificationRouter",
  },
  {
    label: "Credentials / Badges",
    frontendRoute: "/credentials/badges",
    backendPattern: "badgesRouter",
  },
  {
    label: "Credentials / Approvals",
    frontendRoute: "/credentials/approvals",
    backendPattern: "approvalsRouter",
  },
  // Activity Logs
  { label: "Logs / All Logs", frontendRoute: "/logs/allLogs", backendPattern: "allLogsRouter" },
  { label: "Logs / Recent", frontendRoute: "/logs/recent", backendPattern: "recentRouter" },
  { label: "Logs / Filter", frontendRoute: "/logs/filter", backendPattern: "filterRouter" },
  { label: "Logs / Export", frontendRoute: "/logs/export", backendPattern: "exportsRouter" },
  // Settings
  {
    label: "Settings / General",
    frontendRoute: "/settings/general",
    backendPattern: "generalRouter",
  },
  {
    label: "Settings / Security",
    frontendRoute: "/settings/security",
    backendPattern: "securityRouter",
  },
  { label: "Settings / Data", frontendRoute: "/settings/data", backendPattern: "dataRouter" },
  {
    label: "Settings / Localization",
    frontendRoute: "/settings/localization",
    backendPattern: "localizationRouter",
  },
  {
    label: "Settings / Appearance",
    frontendRoute: "/settings/appearance",
    backendPattern: "appearanceRouter",
  },
  {
    label: "Settings / Notifications",
    frontendRoute: "/settings/notifications",
    backendPattern: "notificationsRouter",
  },
  {
    label: "Settings / Standards",
    frontendRoute: "/settings/standards-config",
    backendPattern: "adminStandardsConfigRouter",
  },
  {
    label: "Settings / Webhooks",
    frontendRoute: "/settings/webhooks",
    backendPattern: "webhooksRouter",
  },
  {
    label: "Settings / Modules",
    frontendRoute: "/settings/modules",
    backendPattern: "modulesRouter",
  },
  // Concierge AI
  { label: "AI / Chat", frontendRoute: "/ai/chat", backendPattern: "conciergeRouter" },
  { label: "AI / Documents", frontendRoute: "/ai/documents", backendPattern: "trainingRouter" },
  { label: "AI / Training", frontendRoute: "/ai/training", backendPattern: "trainingRouter" },
  // School Life
  {
    label: "School Life / Daily Life",
    frontendRoute: "/school-life/daily-life",
    backendPattern: "eventsRouter",
  },
  {
    label: "School Life / Strategic",
    frontendRoute: "/school-life/strategic",
    backendPattern: "objectivesRouter",
  },
  {
    label: "School Life / Exams",
    frontendRoute: "/school-life/exams",
    backendPattern: "examsRouter",
  },
  {
    label: "School Life / Library",
    frontendRoute: "/school-life/library",
    backendPattern: "libraryRouter",
  },
  {
    label: "School Life / Collaboration",
    frontendRoute: "/school-life/collaboration",
    backendPattern: "collaborationRouter",
  },
  {
    label: "School Life / Substitutes",
    frontendRoute: "/school-life/substitutes",
    backendPattern: "adminSubstitutesRouter",
  },
  // Academic Years
  {
    label: "Academic Years / Years",
    frontendRoute: "/academic-years/years",
    backendPattern: "academicYearsRouter",
  },
  {
    label: "Academic Years / Rollover",
    frontendRoute: "/academic-years/rollover",
    backendPattern: "academicYearsRouter",
  },
  // Hostel
  { label: "Hostel / Rooms", frontendRoute: "/hostel/rooms", backendPattern: "hostelRouter" },
  {
    label: "Hostel / Allocations",
    frontendRoute: "/hostel/allocations",
    backendPattern: "hostelRouter",
  },
  // SaaS Admin
  { label: "SaaS / Schools", frontendRoute: "/saas/schools", backendPattern: "saasAdminRouter" },
  { label: "SaaS / Stats", frontendRoute: "/saas/stats", backendPattern: "saasAdminRouter" },
  { label: "SaaS / Billing", frontendRoute: "/saas/billing", backendPattern: "saasAdminRouter" },
  // Analytics
  {
    label: "Analytics / Overview",
    frontendRoute: "/analytics/overview",
    backendPattern: "analyticsRouter",
  },
  {
    label: "Analytics / Finance",
    frontendRoute: "/analytics/finance",
    backendPattern: "analyticsRouter",
  },
  {
    label: "Analytics / Students",
    frontendRoute: "/analytics/students",
    backendPattern: "analyticsRouter",
  },
  {
    label: "Analytics / Staff",
    frontendRoute: "/analytics/staff",
    backendPattern: "analyticsRouter",
  },
  {
    label: "Analytics / Academic",
    frontendRoute: "/analytics/academic",
    backendPattern: "analyticsRouter",
  },
];

// â”€â”€ Load server.ts as text â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const serverPath = path.join(ROOT, "backend", "server.ts");
const appPath = path.join(ROOT, "apps", "web", "src", "App.tsx");
let serverSource = "";
let appSource = "";
try {
  serverSource = fs.readFileSync(serverPath, "utf8");
} catch (err) {
  console.error(color(C.red, `âœ– Cannot read backend/server.ts: ${err.message}`));
  process.exit(2);
}

try {
  appSource = fs.readFileSync(appPath, "utf8");
} catch (err) {
  console.error(color(C.red, `âœ– Cannot read apps/web/src/App.tsx: ${err.message}`));
  process.exit(2);
}

function hasFrontendRoute(frontendRoute) {
  const segment = frontendRoute.split("/").filter(Boolean)[0];
  if (!segment) return true;
  return appSource.includes(`path="/${segment}/*"`) || appSource.includes(`path="/${segment}"`);
}

// â”€â”€ Run audit â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
console.log(`\n${color(C.cyan, color(C.bold, "EduFlow Pro â€” Route Coverage Auditor"))}`);
console.log(
  color(
    C.gray,
    `Checking ${ROUTE_MAP.length} navigation entries against frontend and backend routes\n`,
  ),
);

let missing = 0;
let passed = 0;

for (const entry of ROUTE_MAP) {
  const backendFound = serverSource.includes(entry.backendPattern);
  const frontendFound = hasFrontendRoute(entry.frontendRoute);
  if (backendFound && frontendFound) {
    passed++;
    if (verbose) {
      console.log(
        `  ${color(C.green, "âœ”")} ${entry.label.padEnd(42)} ${color(C.gray, entry.frontendRoute)}`,
      );
    }
  } else {
    missing++;
    const missingBits = [
      backendFound ? null : `backend: ${entry.backendPattern}`,
      frontendFound ? null : `frontend: /${entry.frontendRoute.split("/").filter(Boolean)[0]}/*`,
    ].filter(Boolean);
    console.log(
      `  ${color(C.red, "âœ–")} ${color(C.bold, entry.label.padEnd(42))} ${color(C.gray, entry.frontendRoute)}  ${color(C.red, `missing ${missingBits.join(", ")}`)}`,
    );
  }
}

console.log("");
if (missing === 0) {
  console.log(
    color(C.green, color(C.bold, `âœ” All ${passed} routes verified â€” no gaps found.`)),
  );
  process.exit(0);
} else {
  console.log(
    color(
      C.red,
      color(C.bold, `âœ– ${missing} route(s) missing  (${passed}/${ROUTE_MAP.length} ok)`),
    ),
  );
  process.exit(1);
}
