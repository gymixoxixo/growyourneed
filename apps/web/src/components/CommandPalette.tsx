import {
  Activity,
  BarChart2,
  BookOpen,
  Bot,
  Brain,
  Briefcase,
  Brush,
  Building2,
  Bus,
  Calendar,
  CheckSquare,
  Compass,
  Cpu,
  CreditCard,
  FileText,
  Film,
  Flag,
  FolderOpen,
  Globe2,
  GraduationCap,
  Heart,
  HeartPulse,
  LayoutDashboard,
  LifeBuoy,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Plane,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  UserRound,
  Users,
  Utensils,
  Video,
  Wallet,
} from "lucide-react";
import {
  type ChangeEvent,
  type Dispatch,
  type ElementType,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
  type SetStateAction,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import type { StoredAuthRole } from "../lib/auth-routing";
import { readStoredUser } from "../lib/auth-session";
import {
  type FooterAppId,
  type FooterAppWorkspaceRole,
  footerAppIds,
  footerAppTabIds,
} from "../types/footer-apps";

// Types

export interface CommandItem {
  id: string;
  label: string;
  section: string;
  path: string;
  icon: ElementType;
  keywords: string[];
}

interface CommandGroup {
  section: string;
  items: CommandItem[];
}

// Route maps per role

const footerAppCommandMetadata = {
  media: {
    label: "Media",
    icon: Film,
    keywords: ["media", "entertainment", "channels", "shows"],
  },
  studio: {
    label: "Studio",
    icon: Brush,
    keywords: ["studio", "design", "creator", "assets"],
  },
  market: {
    label: "Market",
    icon: ShoppingBag,
    keywords: ["market", "shop", "commerce", "orders"],
  },
  food: {
    label: "Food",
    icon: Utensils,
    keywords: ["food", "restaurants", "delivery", "groceries"],
  },
  booking: {
    label: "Booking",
    icon: Plane,
    keywords: ["booking", "travel", "hotel", "trips"],
  },
  religion: {
    label: "Religion",
    icon: BookOpen,
    keywords: ["religion", "prayer", "quran", "learning"],
  },
  sport: {
    label: "Sport",
    icon: Trophy,
    keywords: ["sport", "scores", "teams", "fitness"],
  },
  wallet: {
    label: "Wallet",
    icon: Wallet,
    keywords: ["wallet", "billing", "payment", "subscriptions"],
  },
} satisfies Record<
  FooterAppId,
  {
    label: string;
    icon: ElementType;
    keywords: string[];
  }
>;

const formatFooterAppTabLabel = (tabId: string) =>
  tabId
    .split("-")
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");

const footerAppRoutePrefixByRole = {
  individual: "/i",
  provider: "/pv",
  teacher: "/t",
  student: "/s",
  parent: "/p",
  admin: "/admin",
} satisfies Record<FooterAppWorkspaceRole, string>;

const footerAppCommandIdPrefixByRole = {
  individual: "i",
  provider: "pv",
  teacher: "t",
  student: "s",
  parent: "p",
  admin: "admin",
} satisfies Record<FooterAppWorkspaceRole, string>;

const buildFooterAppCommands = (workspaceRole: FooterAppWorkspaceRole): CommandItem[] =>
  footerAppIds.flatMap((appId) => {
    const app = footerAppCommandMetadata[appId];
    const routePrefix = footerAppRoutePrefixByRole[workspaceRole];
    const idPrefix = footerAppCommandIdPrefixByRole[workspaceRole];

    return footerAppTabIds[appId].map((tabId) => {
      const tabLabel = formatFooterAppTabLabel(tabId);
      const searchableTab = tabId.replace(/-/g, " ");

      return {
        id: `${idPrefix}-app-${appId}-${tabId}`,
        label: `${app.label} ${tabLabel}`,
        section: "Footer Apps",
        path: `${routePrefix}/apps/${appId}/${tabId}`,
        icon: app.icon,
        keywords: [appId, searchableTab, ...app.keywords, "apps"],
      };
    });
  });

const ADMIN_FOOTER_APP_COMMANDS = buildFooterAppCommands("admin");
const INDIVIDUAL_FOOTER_APP_COMMANDS = buildFooterAppCommands("individual");
const PROVIDER_FOOTER_APP_COMMANDS = buildFooterAppCommands("provider");
const PARENT_FOOTER_APP_COMMANDS = buildFooterAppCommands("parent");
const STUDENT_FOOTER_APP_COMMANDS = buildFooterAppCommands("student");
const TEACHER_FOOTER_APP_COMMANDS = buildFooterAppCommands("teacher");

interface AdminCommandGroup {
  idPrefix: string;
  section: string;
  routeBase: string;
  defaultKeywords: string[];
  items: Array<{
    key: string;
    label: string;
    icon: ElementType;
    keywords: string[];
  }>;
}

const ADMIN_COMMAND_GROUPS = [
  {
    idPrefix: "dashboard",
    section: "Dashboard",
    routeBase: "dashboard",
    defaultKeywords: ["dashboard", "overview"],
    items: [
      {
        key: "overview",
        label: "Dashboard Overview",
        icon: LayoutDashboard,
        keywords: ["home", "stats"],
      },
    ],
  },
  {
    idPrefix: "platform",
    section: "Platform Core",
    routeBase: "platform",
    defaultKeywords: ["platform", "core", "operations"],
    items: [
      {
        key: "profiles",
        label: "User Profiles",
        icon: Users,
        keywords: ["users", "profiles", "accounts"],
      },
      {
        key: "facilities",
        label: "Facilities",
        icon: Building2,
        keywords: ["buildings", "spaces", "facilities"],
      },
      {
        key: "announcements",
        label: "Announcements",
        icon: Megaphone,
        keywords: ["announcements", "news", "notifications"],
      },
      {
        key: "media",
        label: "Inventory",
        icon: ShoppingBag,
        keywords: ["inventory", "assets", "media"],
      },
      {
        key: "transportation",
        label: "Transportation",
        icon: Bus,
        keywords: ["transportation", "routes", "bus"],
      },
      {
        key: "forms",
        label: "Forms",
        icon: FileText,
        keywords: ["forms", "custom forms", "submissions"],
      },
      {
        key: "alumni",
        label: "Alumni",
        icon: GraduationCap,
        keywords: ["alumni", "graduates", "directory"],
      },
      {
        key: "id-cards",
        label: "ID Cards",
        icon: CreditCard,
        keywords: ["id cards", "badges", "identification"],
      },
      {
        key: "assets",
        label: "Assets",
        icon: FolderOpen,
        keywords: ["assets", "equipment", "inventory"],
      },
      {
        key: "donations",
        label: "Donations",
        icon: Heart,
        keywords: ["donations", "fundraising", "giving"],
      },
      {
        key: "compliance",
        label: "Compliance",
        icon: ShieldCheck,
        keywords: ["compliance", "policy", "risk"],
      },
      {
        key: "volunteer-hours",
        label: "Volunteer Hours",
        icon: HeartPulse,
        keywords: ["volunteers", "hours", "service"],
      },
    ],
  },
  {
    idPrefix: "finance",
    section: "Finance",
    routeBase: "finance",
    defaultKeywords: ["finance", "money"],
    items: [
      {
        key: "budget",
        label: "Budget",
        icon: Wallet,
        keywords: ["budget", "spend", "planning"],
      },
      {
        key: "invoices",
        label: "Invoices",
        icon: FileText,
        keywords: ["invoices", "billing", "payments"],
      },
      {
        key: "payroll",
        label: "Payroll",
        icon: CreditCard,
        keywords: ["payroll", "salary", "wages"],
      },
      {
        key: "reports",
        label: "Finance Reports",
        icon: BarChart2,
        keywords: ["reports", "analytics", "finance"],
      },
      {
        key: "fee-structures",
        label: "Fee Structures",
        icon: CreditCard,
        keywords: ["fees", "tuition", "structures"],
      },
      {
        key: "fundraising",
        label: "Fundraising",
        icon: Trophy,
        keywords: ["fundraising", "donations", "campaigns"],
      },
      {
        key: "payments",
        label: "Payments",
        icon: CreditCard,
        keywords: ["payments", "transactions", "billing"],
      },
    ],
  },
  {
    idPrefix: "hr",
    section: "HR & Staff",
    routeBase: "hr",
    defaultKeywords: ["hr", "staff"],
    items: [
      {
        key: "directory",
        label: "Staff Directory",
        icon: Users,
        keywords: ["directory", "employees", "teachers"],
      },
      {
        key: "attendance",
        label: "Staff Attendance",
        icon: Users,
        keywords: ["attendance", "present", "absent"],
      },
      {
        key: "leave",
        label: "Leave Management",
        icon: Calendar,
        keywords: ["leave", "vacation", "absence"],
      },
      {
        key: "recruitment",
        label: "Recruitment",
        icon: Briefcase,
        keywords: ["recruitment", "hiring", "jobs"],
      },
      {
        key: "professional-dev",
        label: "Professional Development",
        icon: GraduationCap,
        keywords: ["professional development", "training", "staff"],
      },
      {
        key: "reviews",
        label: "Staff Reviews",
        icon: Trophy,
        keywords: ["reviews", "performance", "staff"],
      },
    ],
  },
  {
    idPrefix: "admissions",
    section: "Admissions",
    routeBase: "admissions",
    defaultKeywords: ["admissions", "applications"],
    items: [
      {
        key: "pipeline",
        label: "Admissions Pipeline",
        icon: Users,
        keywords: ["pipeline", "inquiries", "applications"],
      },
      {
        key: "process",
        label: "Admissions Process",
        icon: CheckSquare,
        keywords: ["process", "documents", "review"],
      },
      {
        key: "enroll",
        label: "Enrollment",
        icon: GraduationCap,
        keywords: ["enrollment", "students", "admissions"],
      },
      {
        key: "enrollment-funnel",
        label: "Enrollment Funnel",
        icon: TrendingUp,
        keywords: ["funnel", "conversion", "admissions"],
      },
    ],
  },
  {
    idPrefix: "student",
    section: "Student Portal",
    routeBase: "student",
    defaultKeywords: ["students", "student portal"],
    items: [
      {
        key: "learning",
        label: "Student Learning",
        icon: BookOpen,
        keywords: ["learning", "courses", "academics"],
      },
      {
        key: "growth",
        label: "Student Growth & Support",
        icon: Heart,
        keywords: ["growth", "support", "wellness"],
      },
      {
        key: "at-risk",
        label: "At-Risk Students",
        icon: Flag,
        keywords: ["at risk", "intervention", "support"],
      },
      {
        key: "iep",
        label: "IEP",
        icon: FileText,
        keywords: ["iep", "plans", "support"],
      },
      {
        key: "medical",
        label: "Medical Records",
        icon: HeartPulse,
        keywords: ["medical", "health", "records"],
      },
    ],
  },
  {
    idPrefix: "teacher",
    section: "Teacher Cockpit",
    routeBase: "teacher",
    defaultKeywords: ["teacher", "classroom"],
    items: [
      {
        key: "classes",
        label: "Teacher Classes",
        icon: Video,
        keywords: ["classes", "teaching", "courses"],
      },
      {
        key: "assignments",
        label: "Teacher Assignments",
        icon: BookOpen,
        keywords: ["assignments", "homework", "teacher"],
      },
      {
        key: "grading",
        label: "Teacher Grading",
        icon: CheckSquare,
        keywords: ["grading", "grades", "marks"],
      },
      {
        key: "messages",
        label: "Teacher Messages",
        icon: MessageSquare,
        keywords: ["messages", "communication", "teacher"],
      },
      {
        key: "timetable",
        label: "Teacher Timetable",
        icon: Calendar,
        keywords: ["timetable", "schedule", "teacher"],
      },
    ],
  },
  {
    idPrefix: "credentials",
    section: "Credentials",
    routeBase: "credentials",
    defaultKeywords: ["credentials", "records"],
    items: [
      {
        key: "certificates",
        label: "Certificates",
        icon: GraduationCap,
        keywords: ["certificates", "diplomas", "credentials"],
      },
      {
        key: "verification",
        label: "Credential Verification",
        icon: ShieldCheck,
        keywords: ["verification", "credentials", "validate"],
      },
      {
        key: "badges",
        label: "Badges",
        icon: Trophy,
        keywords: ["badges", "awards", "credentials"],
      },
      {
        key: "approvals",
        label: "Approvals",
        icon: CheckSquare,
        keywords: ["approvals", "review", "credentials"],
      },
    ],
  },
  {
    idPrefix: "logs",
    section: "Activity Logs",
    routeBase: "logs",
    defaultKeywords: ["logs", "audit", "activity"],
    items: [
      {
        key: "allLogs",
        label: "All Logs",
        icon: FileText,
        keywords: ["all logs", "audit", "history"],
      },
      {
        key: "recent",
        label: "Recent Logs",
        icon: Activity,
        keywords: ["recent", "activity", "logs"],
      },
      {
        key: "filter",
        label: "Filter Logs",
        icon: Search,
        keywords: ["filter", "search", "logs"],
      },
      {
        key: "export",
        label: "Export Logs",
        icon: FileText,
        keywords: ["export", "download", "logs"],
      },
    ],
  },
  {
    idPrefix: "settings",
    section: "Settings",
    routeBase: "settings",
    defaultKeywords: ["settings", "configuration"],
    items: [
      {
        key: "general",
        label: "General Settings",
        icon: Settings,
        keywords: ["general", "preferences"],
      },
      {
        key: "security",
        label: "Security Settings",
        icon: ShieldCheck,
        keywords: ["security", "password", "auth"],
      },
      {
        key: "data",
        label: "Data Settings",
        icon: FolderOpen,
        keywords: ["data", "import", "export"],
      },
      {
        key: "localization",
        label: "Localization",
        icon: Globe2,
        keywords: ["localization", "language", "region"],
      },
      {
        key: "appearance",
        label: "Appearance",
        icon: Sparkles,
        keywords: ["appearance", "theme", "look"],
      },
      {
        key: "notifications",
        label: "Notification Settings",
        icon: MessageSquare,
        keywords: ["notifications", "alerts", "preferences"],
      },
      {
        key: "standards-config",
        label: "Standards Configuration",
        icon: Target,
        keywords: ["standards", "configuration", "academics"],
      },
      {
        key: "webhooks",
        label: "Webhooks",
        icon: Compass,
        keywords: ["webhooks", "integrations", "events"],
      },
      {
        key: "modules",
        label: "Modules",
        icon: ShoppingBag,
        keywords: ["modules", "features", "configuration"],
      },
      {
        key: "plugins",
        label: "Plugins",
        icon: Brush,
        keywords: ["plugins", "extensions", "integrations"],
      },
    ],
  },
  {
    idPrefix: "ai",
    section: "Concierge AI",
    routeBase: "ai",
    defaultKeywords: ["ai", "concierge", "assistant"],
    items: [
      {
        key: "chat",
        label: "Concierge AI Chat",
        icon: Bot,
        keywords: ["chat", "assistant"],
      },
      {
        key: "documents",
        label: "Concierge Documents",
        icon: FileText,
        keywords: ["documents", "knowledge"],
      },
      {
        key: "training",
        label: "Concierge Training",
        icon: Brain,
        keywords: ["training", "knowledge", "ai"],
      },
    ],
  },
  {
    idPrefix: "school-life",
    section: "School Life",
    routeBase: "school-life",
    defaultKeywords: ["school life", "operations"],
    items: [
      {
        key: "daily-life",
        label: "Daily Life",
        icon: Calendar,
        keywords: ["calendar", "events", "daily"],
      },
      {
        key: "strategic",
        label: "Strategic Goals",
        icon: Target,
        keywords: ["strategic", "goals", "kpis"],
      },
      {
        key: "exams",
        label: "Exams",
        icon: FileText,
        keywords: ["exams", "tests", "assessment"],
      },
      {
        key: "library",
        label: "Library",
        icon: BookOpen,
        keywords: ["library", "books", "reading"],
      },
      {
        key: "collaboration",
        label: "Collaboration",
        icon: MessageCircle,
        keywords: ["collaboration", "teams", "school life"],
      },
      {
        key: "substitutes",
        label: "Substitutes",
        icon: Users,
        keywords: ["substitutes", "coverage", "staff"],
      },
    ],
  },
  {
    idPrefix: "academic-years",
    section: "Academic Years",
    routeBase: "academic-years",
    defaultKeywords: ["academic years", "calendar"],
    items: [
      {
        key: "years",
        label: "Academic Years",
        icon: Calendar,
        keywords: ["years", "terms", "sessions"],
      },
      {
        key: "rollover",
        label: "Academic Rollover",
        icon: Activity,
        keywords: ["rollover", "promotion", "year end"],
      },
    ],
  },
  {
    idPrefix: "hostel",
    section: "Hostel",
    routeBase: "hostel",
    defaultKeywords: ["hostel", "boarding"],
    items: [
      {
        key: "rooms",
        label: "Hostel Rooms",
        icon: Building2,
        keywords: ["rooms", "boarding", "hostel"],
      },
      {
        key: "allocations",
        label: "Hostel Allocations",
        icon: Users,
        keywords: ["allocations", "students", "boarding"],
      },
    ],
  },
  {
    idPrefix: "analytics",
    section: "Analytics",
    routeBase: "analytics",
    defaultKeywords: ["analytics", "reports", "data"],
    items: [
      {
        key: "overview",
        label: "Analytics Overview",
        icon: TrendingUp,
        keywords: ["overview", "dashboard"],
      },
      {
        key: "finance",
        label: "Finance Analytics",
        icon: CreditCard,
        keywords: ["finance", "revenue"],
      },
      {
        key: "students",
        label: "Student Analytics",
        icon: GraduationCap,
        keywords: ["students", "analytics"],
      },
      {
        key: "staff",
        label: "Staff Analytics",
        icon: Users,
        keywords: ["staff", "analytics"],
      },
      {
        key: "academic",
        label: "Academic Analytics",
        icon: BookOpen,
        keywords: ["academic", "learning"],
      },
    ],
  },
] satisfies AdminCommandGroup[];

const ADMIN_COMMANDS: CommandItem[] = [
  ...ADMIN_COMMAND_GROUPS.flatMap((group) =>
    group.items.map((item) => ({
      id: `a-${group.idPrefix}-${item.key}`,
      label: item.label,
      section: group.section,
      path: `/${group.routeBase}/${item.key}`,
      icon: item.icon,
      keywords: [...group.defaultKeywords, ...item.keywords],
    })),
  ),
  {
    id: "a-profile",
    label: "My Profile",
    section: "Account",
    path: "/profile",
    icon: Users,
    keywords: ["profile", "account", "settings"],
  },
  ...ADMIN_FOOTER_APP_COMMANDS,
];

const TEACHER_COMMANDS: CommandItem[] = [
  {
    id: "t-today",
    label: "Today's Command Center",
    section: "Dashboard",
    path: "/t/today/command-center",
    icon: LayoutDashboard,
    keywords: ["home", "today", "dashboard", "command center"],
  },
  {
    id: "t-classes-all",
    label: "All Classes",
    section: "Classes",
    path: "/t/my-classes/all-classes",
    icon: BookOpen,
    keywords: ["classes", "courses", "teaching"],
  },
  {
    id: "t-classes-detail",
    label: "Class Detail",
    section: "Classes",
    path: "/t/my-classes/class-detail",
    icon: FileText,
    keywords: ["class", "detail", "students", "roster"],
  },
  {
    id: "t-timetable",
    label: "My Timetable",
    section: "Classes",
    path: "/t/my-classes/my-timetable",
    icon: Calendar,
    keywords: ["timetable", "schedule", "calendar"],
  },
  {
    id: "t-attendance",
    label: "Take Attendance",
    section: "Attendance",
    path: "/t/attendance/take-attendance",
    icon: Users,
    keywords: ["attendance", "roll call", "present"],
  },
  {
    id: "t-attendance-history",
    label: "Attendance History",
    section: "Attendance",
    path: "/t/attendance/history",
    icon: Calendar,
    keywords: ["attendance", "history", "absences", "present"],
  },
  {
    id: "t-attendance-reports",
    label: "Attendance Reports",
    section: "Attendance",
    path: "/t/attendance/reports",
    icon: BarChart2,
    keywords: ["attendance", "reports", "analytics"],
  },
  {
    id: "t-health",
    label: "Student Health",
    section: "Health",
    path: "/t/health/student-health",
    icon: HeartPulse,
    keywords: ["health", "medical", "student wellness"],
  },
  {
    id: "t-transport",
    label: "Transport Routes",
    section: "Transport",
    path: "/t/transport/routes",
    icon: Bus,
    keywords: ["transport", "bus", "routes"],
  },
  {
    id: "t-lessons-calendar",
    label: "Lesson Calendar",
    section: "Lessons",
    path: "/t/lessons/calendar",
    icon: Calendar,
    keywords: ["lessons", "calendar", "planning"],
  },
  {
    id: "t-lessons-create-plan",
    label: "Create Lesson Plan",
    section: "Lessons",
    path: "/t/lessons/create-plan",
    icon: FileText,
    keywords: ["lessons", "create", "plan"],
  },
  {
    id: "t-lessons-my-plans",
    label: "My Lesson Plans",
    section: "Lessons",
    path: "/t/lessons/my-plans",
    icon: BookOpen,
    keywords: ["lessons", "plans", "teaching"],
  },
  {
    id: "t-lessons-resources",
    label: "Lesson Resources",
    section: "Lessons",
    path: "/t/lessons/resources",
    icon: FolderOpen,
    keywords: ["lessons", "resources", "materials"],
  },
  {
    id: "t-lessons-curriculum",
    label: "Curriculum",
    section: "Lessons",
    path: "/t/lessons/curriculum",
    icon: GraduationCap,
    keywords: ["curriculum", "lessons", "standards"],
  },
  {
    id: "t-lessons-ai-plans",
    label: "AI Lesson Plans",
    section: "Lessons",
    path: "/t/lessons/ai-plans",
    icon: Bot,
    keywords: ["ai", "lessons", "plans"],
  },
  {
    id: "t-lessons-blueprints",
    label: "Lesson Blueprints",
    section: "Lessons",
    path: "/t/lessons/blueprints",
    icon: FileText,
    keywords: ["lessons", "blueprints", "templates"],
  },
  {
    id: "t-assignments-all",
    label: "All Assignments",
    section: "Assignments",
    path: "/t/assignments/all-assignments",
    icon: FileText,
    keywords: ["assignments", "homework", "tasks"],
  },
  {
    id: "t-assignments-create",
    label: "Create Assignment",
    section: "Assignments",
    path: "/t/assignments/create-new",
    icon: FileText,
    keywords: ["assignments", "create", "homework"],
  },
  {
    id: "t-assignments-submissions",
    label: "Assignment Submissions",
    section: "Assignments",
    path: "/t/assignments/submissions",
    icon: CheckSquare,
    keywords: ["assignments", "submissions", "grading"],
  },
  {
    id: "t-assignments-speed-grader",
    label: "Speed Grader",
    section: "Assignments",
    path: "/t/assignments/speed-grader",
    icon: Bot,
    keywords: ["grading", "speed grader", "assignments"],
  },
  {
    id: "t-assignments-rubrics",
    label: "Assignment Rubrics",
    section: "Assignments",
    path: "/t/assignments/rubrics",
    icon: GraduationCap,
    keywords: ["rubrics", "assignments", "criteria"],
  },
  {
    id: "t-assignments-differentiated",
    label: "Differentiated Assignments",
    section: "Assignments",
    path: "/t/assignments/differentiated",
    icon: Users,
    keywords: ["differentiated", "assignments", "students"],
  },
  {
    id: "t-gradebook-entry",
    label: "Grade Entry",
    section: "Gradebook",
    path: "/t/gradebook/grade-entry",
    icon: FileText,
    keywords: ["grades", "grading", "marks", "scores"],
  },
  {
    id: "t-gradebook-mastery",
    label: "Mastery View",
    section: "Gradebook",
    path: "/t/gradebook/mastery-view",
    icon: Target,
    keywords: ["mastery", "gradebook", "standards"],
  },
  {
    id: "t-gradebook-reports",
    label: "Gradebook Reports",
    section: "Gradebook",
    path: "/t/gradebook/reports",
    icon: BarChart2,
    keywords: ["gradebook", "reports", "analytics"],
  },
  {
    id: "t-gradebook-comment-bank",
    label: "Comment Bank",
    section: "Gradebook",
    path: "/t/gradebook/comment-bank",
    icon: MessageSquare,
    keywords: ["comments", "gradebook", "feedback"],
  },
  {
    id: "t-gradebook-standards",
    label: "Gradebook Standards",
    section: "Gradebook",
    path: "/t/gradebook/standards",
    icon: Target,
    keywords: ["standards", "gradebook", "mastery"],
  },
  {
    id: "t-exams-schedule",
    label: "Exam Schedule",
    section: "Exams",
    path: "/t/exams/schedule",
    icon: Calendar,
    keywords: ["exams", "tests", "schedule"],
  },
  {
    id: "t-exams-marks",
    label: "Exam Marks Entry",
    section: "Exams",
    path: "/t/exams/marks-entry",
    icon: FileText,
    keywords: ["exams", "marks", "entry"],
  },
  {
    id: "t-exams-results",
    label: "Exam Results",
    section: "Exams",
    path: "/t/exams/results",
    icon: BarChart2,
    keywords: ["exams", "results", "scores"],
  },
  {
    id: "t-exams-ai-generator",
    label: "AI Exam Generator",
    section: "Exams",
    path: "/t/exams/ai-generator",
    icon: Bot,
    keywords: ["ai", "exams", "generator"],
  },
  {
    id: "t-exams-integrity",
    label: "Exam Integrity",
    section: "Exams",
    path: "/t/exams/integrity",
    icon: ShieldCheck,
    keywords: ["exams", "integrity", "proctoring"],
  },
  {
    id: "t-messages",
    label: "Messages",
    section: "Communication",
    path: "/t/messages/inbox",
    icon: MessageSquare,
    keywords: ["messages", "inbox", "communicate"],
  },
  {
    id: "t-messages-compose",
    label: "Compose Message",
    section: "Communication",
    path: "/t/messages/compose",
    icon: MessageSquare,
    keywords: ["messages", "compose", "send"],
  },
  {
    id: "t-messages-defaults",
    label: "Message Defaults",
    section: "Communication",
    path: "/t/messages/defaults",
    icon: Settings,
    keywords: ["messages", "defaults", "settings"],
  },
  {
    id: "t-messages-notifications",
    label: "Message Notifications",
    section: "Communication",
    path: "/t/messages/notifications",
    icon: MessageCircle,
    keywords: ["messages", "notifications", "alerts"],
  },
  {
    id: "t-messages-sla",
    label: "Message SLA Policies",
    section: "Communication",
    path: "/t/messages/sla-policies",
    icon: ShieldCheck,
    keywords: ["messages", "sla", "policies"],
  },
  {
    id: "t-messages-legal-templates",
    label: "Legal Templates",
    section: "Communication",
    path: "/t/messages/legal-templates",
    icon: FileText,
    keywords: ["messages", "legal", "templates"],
  },
  {
    id: "t-messages-email-templates",
    label: "Email Templates",
    section: "Communication",
    path: "/t/messages/email-templates",
    icon: BookOpen,
    keywords: ["messages", "email", "templates"],
  },
  {
    id: "t-messages-appearance",
    label: "Message Appearance",
    section: "Communication",
    path: "/t/messages/appearance",
    icon: FileText,
    keywords: ["messages", "appearance", "branding"],
  },
  {
    id: "t-announce-feed",
    label: "Announcement Feed",
    section: "Communication",
    path: "/t/announce/feed",
    icon: MessageSquare,
    keywords: ["announcements", "news", "feed"],
  },
  {
    id: "t-announce-create",
    label: "Create Announcement",
    section: "Communication",
    path: "/t/announce/create",
    icon: MessageSquare,
    keywords: ["announcements", "create", "news"],
  },
  {
    id: "t-behavior-log",
    label: "Behavior Log",
    section: "Behavior",
    path: "/t/behavior/behavior-log",
    icon: FileText,
    keywords: ["behavior", "log", "notes"],
  },
  {
    id: "t-behavior-add-note",
    label: "Add Behavior Note",
    section: "Behavior",
    path: "/t/behavior/add-note",
    icon: FileText,
    keywords: ["behavior", "note", "student"],
  },
  {
    id: "t-behavior-praise",
    label: "Praise Board",
    section: "Behavior",
    path: "/t/behavior/praise-board",
    icon: Heart,
    keywords: ["behavior", "praise", "recognition"],
  },
  {
    id: "t-meetings-upcoming",
    label: "Upcoming Meetings",
    section: "Meetings",
    path: "/t/meetings/upcoming",
    icon: Calendar,
    keywords: ["meetings", "upcoming", "calendar"],
  },
  {
    id: "t-meetings-schedule",
    label: "Schedule Meeting",
    section: "Meetings",
    path: "/t/meetings/schedule",
    icon: Video,
    keywords: ["meetings", "schedule", "video"],
  },
  {
    id: "t-meetings-office-hours",
    label: "Office Hours",
    section: "Meetings",
    path: "/t/meetings/office-hours",
    icon: Users,
    keywords: ["meetings", "office hours", "students"],
  },
  {
    id: "t-meetings-parent-conferences",
    label: "Parent Conferences",
    section: "Meetings",
    path: "/t/meetings/ptc",
    icon: Calendar,
    keywords: ["meetings", "parent", "conferences"],
  },
  {
    id: "t-reports-class-analytics",
    label: "Class Analytics",
    section: "Reports",
    path: "/t/reports/class-analytics",
    icon: BarChart2,
    keywords: ["reports", "analytics", "class"],
  },
  {
    id: "t-reports-student-progress",
    label: "Student Progress",
    section: "Reports",
    path: "/t/reports/student-progress",
    icon: Bot,
    keywords: ["reports", "student", "progress"],
  },
  {
    id: "t-reports-at-risk",
    label: "At-Risk Reports",
    section: "Reports",
    path: "/t/reports/at-risk",
    icon: Flag,
    keywords: ["reports", "at risk", "students"],
  },
  {
    id: "t-concierge-assistant",
    label: "AI Assistant",
    section: "Concierge AI",
    path: "/t/concierge/assistant",
    icon: Bot,
    keywords: ["ai", "assistant", "concierge"],
  },
  {
    id: "t-concierge-class-tasks",
    label: "Class Tasks",
    section: "Concierge AI",
    path: "/t/concierge/class-tasks",
    icon: CheckSquare,
    keywords: ["ai", "class tasks", "concierge"],
  },
  {
    id: "t-concierge-attendance-insights",
    label: "Attendance Insights",
    section: "Concierge AI",
    path: "/t/concierge/attendance-insights",
    icon: BarChart2,
    keywords: ["ai", "attendance", "insights"],
  },
  {
    id: "t-concierge-grading-help",
    label: "Grading Help",
    section: "Concierge AI",
    path: "/t/concierge/grading-help",
    icon: FileText,
    keywords: ["ai", "grading", "help"],
  },
  {
    id: "t-concierge-communication-drafts",
    label: "Communication Drafts",
    section: "Concierge AI",
    path: "/t/concierge/communication-drafts",
    icon: MessageSquare,
    keywords: ["ai", "communication", "drafts"],
  },
  {
    id: "t-concierge-settings",
    label: "AI Settings",
    section: "Concierge AI",
    path: "/t/concierge/ai-settings",
    icon: Settings,
    keywords: ["ai", "settings", "concierge"],
  },
  {
    id: "t-profile",
    label: "My Profile",
    section: "Account",
    path: "/t/profile/my-profile",
    icon: Users,
    keywords: ["profile", "account", "settings"],
  },
  {
    id: "t-profile-preferences",
    label: "Profile Preferences",
    section: "Account",
    path: "/t/profile/preferences",
    icon: Settings,
    keywords: ["profile", "preferences", "settings"],
  },
  {
    id: "t-profile-notifications",
    label: "Notification Preferences",
    section: "Account",
    path: "/t/profile/notifications",
    icon: MessageSquare,
    keywords: ["notifications", "alerts", "preferences", "profile"],
  },
  {
    id: "t-support-help",
    label: "Help Center",
    section: "Support",
    path: "/t/support/help-center",
    icon: MessageSquare,
    keywords: ["support", "help", "teacher"],
  },
  {
    id: "t-support-ticket",
    label: "Submit Support Ticket",
    section: "Support",
    path: "/t/support/submit-ticket",
    icon: FileText,
    keywords: ["support", "ticket", "help"],
  },
  {
    id: "t-portfolios-overview",
    label: "Student Portfolios",
    section: "Portfolios",
    path: "/t/portfolios/overview",
    icon: Briefcase,
    keywords: ["portfolios", "students", "work"],
  },
  {
    id: "t-portfolios-by-student",
    label: "Portfolio By Student",
    section: "Portfolios",
    path: "/t/portfolios/by-student",
    icon: Users,
    keywords: ["portfolios", "student", "work"],
  },
  {
    id: "t-polls-active",
    label: "Active Polls",
    section: "Polls",
    path: "/t/polls/active",
    icon: MessageCircle,
    keywords: ["polls", "active", "questions"],
  },
  {
    id: "t-polls-results",
    label: "Poll Results",
    section: "Polls",
    path: "/t/polls/results",
    icon: BarChart2,
    keywords: ["polls", "results", "analytics"],
  },
  {
    id: "t-polls-create",
    label: "Create Poll",
    section: "Polls",
    path: "/t/polls/create",
    icon: CheckSquare,
    keywords: ["polls", "create", "questions"],
  },
  {
    id: "t-seating-charts",
    label: "Seating Charts",
    section: "Seating",
    path: "/t/seating/charts",
    icon: LayoutDashboard,
    keywords: ["seating", "charts", "classroom"],
  },
  {
    id: "t-seating-builder",
    label: "Seating Builder",
    section: "Seating",
    path: "/t/seating/builder",
    icon: CheckSquare,
    keywords: ["seating", "builder", "classroom"],
  },
  ...TEACHER_FOOTER_APP_COMMANDS,
];

const STUDENT_COMMANDS: CommandItem[] = [
  {
    id: "s-today",
    label: "Today's Dashboard",
    section: "Dashboard",
    path: "/s/today/command-center",
    icon: LayoutDashboard,
    keywords: ["home", "today", "dashboard"],
  },
  {
    id: "s-courses",
    label: "My Courses",
    section: "Academics",
    path: "/s/my-courses/enrolled",
    icon: BookOpen,
    keywords: ["courses", "subjects", "enrolled"],
  },
  {
    id: "s-course-resources",
    label: "Course Resources",
    section: "Academics",
    path: "/s/my-courses/resources",
    icon: BookOpen,
    keywords: ["courses", "resources", "materials", "subjects"],
  },
  {
    id: "s-assignments",
    label: "My Assignments",
    section: "Academics",
    path: "/s/assignments/my-assignments",
    icon: FileText,
    keywords: ["assignments", "homework", "tasks"],
  },
  {
    id: "s-assignment-submit",
    label: "Submit Assignment",
    section: "Academics",
    path: "/s/assignments/submit",
    icon: FileText,
    keywords: ["assignments", "submit", "upload", "homework"],
  },
  {
    id: "s-grades",
    label: "My Grades",
    section: "Academics",
    path: "/s/grades/my-grades",
    icon: GraduationCap,
    keywords: ["grades", "marks", "scores", "results"],
  },
  {
    id: "s-transcript",
    label: "Transcript",
    section: "Academics",
    path: "/s/grades/transcript",
    icon: GraduationCap,
    keywords: ["transcript", "grades", "records", "request"],
  },
  {
    id: "s-attendance",
    label: "My Attendance",
    section: "Academics",
    path: "/s/attendance/my-attendance",
    icon: Users,
    keywords: ["attendance", "present", "absent"],
  },
  {
    id: "s-attendance-history",
    label: "Attendance History",
    section: "Academics",
    path: "/s/attendance/history",
    icon: Users,
    keywords: ["attendance", "history", "absence", "present"],
  },
  {
    id: "s-health",
    label: "My Health",
    section: "Student Life",
    path: "/s/health/my-health",
    icon: HeartPulse,
    keywords: ["health", "medical", "wellness", "care"],
  },
  {
    id: "s-transport",
    label: "My Route",
    section: "Student Life",
    path: "/s/transport/my-route",
    icon: Bus,
    keywords: ["transport", "bus", "route", "pickup"],
  },
  {
    id: "s-timetable",
    label: "My Timetable",
    section: "Schedule",
    path: "/s/timetable/week-view",
    icon: Calendar,
    keywords: ["timetable", "schedule", "classes today"],
  },
  {
    id: "s-class-schedule",
    label: "Class Schedule",
    section: "Schedule",
    path: "/s/timetable/class-schedule",
    icon: Calendar,
    keywords: ["classes", "schedule", "timetable", "periods"],
  },
  {
    id: "s-exams",
    label: "Exams Schedule",
    section: "Academics",
    path: "/s/exams/schedule",
    icon: FileText,
    keywords: ["exams", "tests", "schedule"],
  },
  {
    id: "s-exam-results",
    label: "Exam Results",
    section: "Academics",
    path: "/s/exams/results",
    icon: FileText,
    keywords: ["exams", "results", "tests", "scores"],
  },
  {
    id: "s-messages",
    label: "Messages",
    section: "Communication",
    path: "/s/messages/inbox",
    icon: MessageSquare,
    keywords: ["messages", "inbox", "communicate"],
  },
  {
    id: "s-compose-message",
    label: "Compose Message",
    section: "Communication",
    path: "/s/messages/compose",
    icon: MessageSquare,
    keywords: ["messages", "compose", "send", "communicate"],
  },
  {
    id: "s-announce",
    label: "Announcements",
    section: "Information",
    path: "/s/announcements/feed",
    icon: MessageSquare,
    keywords: ["announcements", "news", "updates"],
  },
  {
    id: "s-library",
    label: "Library",
    section: "Resources",
    path: "/s/library/books",
    icon: BookOpen,
    keywords: ["library", "books", "reading"],
  },
  {
    id: "s-borrowed-books",
    label: "Borrowed Books",
    section: "Resources",
    path: "/s/library/borrowed",
    icon: BookOpen,
    keywords: ["library", "borrowed", "books", "loans"],
  },
  {
    id: "s-profile",
    label: "My Profile",
    section: "Account",
    path: "/s/profile/my-profile",
    icon: Users,
    keywords: ["profile", "account", "settings"],
  },
  {
    id: "s-profile-preferences",
    label: "Profile Preferences",
    section: "Account",
    path: "/s/profile/preferences",
    icon: Settings,
    keywords: ["profile", "preferences", "settings"],
  },
  {
    id: "s-profile-notifications",
    label: "Notification Preferences",
    section: "Account",
    path: "/s/profile/notifications",
    icon: MessageSquare,
    keywords: ["notifications", "alerts", "preferences", "profile"],
  },
  {
    id: "s-support",
    label: "Student Support",
    section: "Support",
    path: "/s/support/help-center",
    icon: MessageSquare,
    keywords: ["support", "help", "tickets", "student"],
  },
  {
    id: "s-submit-ticket",
    label: "Submit Support Ticket",
    section: "Support",
    path: "/s/support/submit-ticket",
    icon: MessageSquare,
    keywords: ["support", "ticket", "help", "submit"],
  },
  {
    id: "s-ai-tutor",
    label: "AI Tutor Chat",
    section: "Learning",
    path: "/s/ai-tutor/chat",
    icon: Bot,
    keywords: ["ai", "tutor", "chat", "study"],
  },
  {
    id: "s-ai-tutor-history",
    label: "AI Tutor History",
    section: "Learning",
    path: "/s/ai-tutor/history",
    icon: Bot,
    keywords: ["ai", "tutor", "history", "chat"],
  },
  {
    id: "s-discussions",
    label: "Discussions",
    section: "Learning",
    path: "/s/discussions/all",
    icon: MessageCircle,
    keywords: ["discussions", "posts", "forum", "classmates"],
  },
  {
    id: "s-my-posts",
    label: "My Discussion Posts",
    section: "Learning",
    path: "/s/discussions/my-posts",
    icon: MessageCircle,
    keywords: ["discussions", "posts", "mine", "forum"],
  },
  {
    id: "s-content",
    label: "Browse Content",
    section: "Resources",
    path: "/s/content/browse",
    icon: FolderOpen,
    keywords: ["content", "browse", "resources", "materials"],
  },
  {
    id: "s-recent-content",
    label: "Recent Content",
    section: "Resources",
    path: "/s/content/recent",
    icon: FolderOpen,
    keywords: ["content", "recent", "resources", "materials"],
  },
  {
    id: "s-portfolio",
    label: "My Portfolio",
    section: "Portfolio",
    path: "/s/portfolio/my-work",
    icon: Briefcase,
    keywords: ["portfolio", "work", "projects", "artifacts"],
  },
  {
    id: "s-portfolio-add",
    label: "Add Portfolio Item",
    section: "Portfolio",
    path: "/s/portfolio/add",
    icon: Briefcase,
    keywords: ["portfolio", "add", "work", "artifact"],
  },
  {
    id: "s-standards",
    label: "Standards Mastery",
    section: "Academics",
    path: "/s/standards/mastery",
    icon: Target,
    keywords: ["standards", "mastery", "skills", "competency"],
  },
  {
    id: "s-quizzes",
    label: "Available Quizzes",
    section: "Academics",
    path: "/s/quizzes/available",
    icon: CheckSquare,
    keywords: ["quizzes", "available", "tests", "practice"],
  },
  {
    id: "s-quiz-results",
    label: "Quiz Results",
    section: "Academics",
    path: "/s/quizzes/results",
    icon: CheckSquare,
    keywords: ["quizzes", "results", "scores", "practice"],
  },
  {
    id: "s-career",
    label: "Career Explorer",
    section: "Planning",
    path: "/s/career/explore",
    icon: Compass,
    keywords: ["career", "explore", "planning", "pathways"],
  },
  {
    id: "s-career-tracker",
    label: "Career Tracker",
    section: "Planning",
    path: "/s/career/tracker",
    icon: Compass,
    keywords: ["career", "tracker", "goals", "planning"],
  },
  {
    id: "s-goals",
    label: "My Goals",
    section: "Planning",
    path: "/s/goals/my-goals",
    icon: Flag,
    keywords: ["goals", "planning", "targets", "progress"],
  },
  {
    id: "s-goal-progress",
    label: "Goal Progress",
    section: "Planning",
    path: "/s/goals/progress",
    icon: Flag,
    keywords: ["goals", "progress", "targets", "planning"],
  },
  {
    id: "s-collaborate",
    label: "Collaboration Groups",
    section: "Collaboration",
    path: "/s/collaborate/groups",
    icon: Users,
    keywords: ["collaborate", "groups", "teams", "classmates"],
  },
  {
    id: "s-collaboration-tasks",
    label: "Collaboration Tasks",
    section: "Collaboration",
    path: "/s/collaborate/tasks",
    icon: Users,
    keywords: ["collaborate", "tasks", "teams", "classmates"],
  },
  {
    id: "s-virtual-class",
    label: "Virtual Class Sessions",
    section: "Learning",
    path: "/s/virtual-class/sessions",
    icon: Video,
    keywords: ["virtual", "class", "sessions", "live"],
  },
  ...STUDENT_FOOTER_APP_COMMANDS,
];

const PARENT_COMMANDS: CommandItem[] = [
  {
    id: "p-dash",
    label: "Dashboard Overview",
    section: "Dashboard",
    path: "/p/dashboard/overview",
    icon: LayoutDashboard,
    keywords: ["home", "dashboard", "overview"],
  },
  {
    id: "p-children",
    label: "My Children",
    section: "Family",
    path: "/p/my-children/children",
    icon: Users,
    keywords: ["children", "kids", "family"],
  },
  {
    id: "p-child-detail",
    label: "Child Detail",
    section: "Family",
    path: "/p/my-children/child-detail",
    icon: Users,
    keywords: ["children", "child", "detail", "family"],
  },
  {
    id: "p-grades",
    label: "All Grades",
    section: "Academics",
    path: "/p/grades/all-grades",
    icon: BarChart2,
    keywords: ["grades", "marks", "results", "scores"],
  },
  {
    id: "p-report-card",
    label: "Report Card",
    section: "Academics",
    path: "/p/grades/report-card",
    icon: GraduationCap,
    keywords: ["report card", "grades", "marks", "results"],
  },
  {
    id: "p-attendance",
    label: "Attendance Summary",
    section: "Academics",
    path: "/p/attendance/summary",
    icon: Users,
    keywords: ["attendance", "present", "absent"],
  },
  {
    id: "p-attendance-history",
    label: "Attendance History",
    section: "Academics",
    path: "/p/attendance/history",
    icon: Calendar,
    keywords: ["attendance", "history", "present", "absent"],
  },
  {
    id: "p-assignments",
    label: "All Assignments",
    section: "Academics",
    path: "/p/assignments/all-assignments",
    icon: FileText,
    keywords: ["assignments", "homework"],
  },
  {
    id: "p-pending-assignments",
    label: "Pending Assignments",
    section: "Academics",
    path: "/p/assignments/pending",
    icon: FileText,
    keywords: ["assignments", "pending", "homework"],
  },
  {
    id: "p-exams",
    label: "Exam Schedule",
    section: "Academics",
    path: "/p/exams/schedule",
    icon: FileText,
    keywords: ["exams", "tests", "schedule"],
  },
  {
    id: "p-exam-results",
    label: "Exam Results",
    section: "Academics",
    path: "/p/exams/results",
    icon: BarChart2,
    keywords: ["exams", "tests", "results", "scores"],
  },
  {
    id: "p-fees",
    label: "Outstanding Fees",
    section: "Finance",
    path: "/p/fees/outstanding",
    icon: CreditCard,
    keywords: ["fees", "payments", "billing", "tuition"],
  },
  {
    id: "p-fee-history",
    label: "Fee History",
    section: "Finance",
    path: "/p/fees/history",
    icon: CreditCard,
    keywords: ["fees", "payments", "history", "billing"],
  },
  {
    id: "p-messages",
    label: "Messages",
    section: "Communication",
    path: "/p/messages/inbox",
    icon: MessageSquare,
    keywords: ["messages", "inbox", "communicate"],
  },
  {
    id: "p-compose-message",
    label: "Compose Message",
    section: "Communication",
    path: "/p/messages/compose",
    icon: MessageSquare,
    keywords: ["messages", "compose", "send", "communicate"],
  },
  {
    id: "p-announce",
    label: "Announcements",
    section: "Information",
    path: "/p/announcements/feed",
    icon: MessageSquare,
    keywords: ["announcements", "news"],
  },
  {
    id: "p-profile",
    label: "My Profile",
    section: "Account",
    path: "/p/profile/my-profile",
    icon: Users,
    keywords: ["profile", "account", "settings"],
  },
  {
    id: "p-profile-preferences",
    label: "Profile Preferences",
    section: "Account",
    path: "/p/profile/preferences",
    icon: Settings,
    keywords: ["profile", "preferences", "settings"],
  },
  {
    id: "p-profile-notifications",
    label: "Notification Preferences",
    section: "Account",
    path: "/p/profile/notifications",
    icon: MessageSquare,
    keywords: ["notifications", "alerts", "preferences", "profile"],
  },
  {
    id: "p-support",
    label: "Help Center",
    section: "Support",
    path: "/p/support/help-center",
    icon: MessageSquare,
    keywords: ["support", "help", "tickets", "parent"],
  },
  {
    id: "p-submit-ticket",
    label: "Submit Support Ticket",
    section: "Support",
    path: "/p/support/submit-ticket",
    icon: MessageSquare,
    keywords: ["support", "ticket", "help", "submit"],
  },
  {
    id: "p-safe-arrival",
    label: "Report Absence",
    section: "Safety",
    path: "/p/safe-arrival/report",
    icon: ShieldCheck,
    keywords: ["safe arrival", "absence", "report", "attendance"],
  },
  {
    id: "p-safe-arrival-history",
    label: "Safe Arrival Reports",
    section: "Safety",
    path: "/p/safe-arrival/history",
    icon: ShieldCheck,
    keywords: ["safe arrival", "absence", "history", "reports"],
  },
  {
    id: "p-conference-booking",
    label: "Book Conference Slot",
    section: "Conferences",
    path: "/p/conferences/book",
    icon: Calendar,
    keywords: ["conferences", "meetings", "booking", "slot"],
  },
  {
    id: "p-conference-bookings",
    label: "My Conference Bookings",
    section: "Conferences",
    path: "/p/conferences/my-bookings",
    icon: Calendar,
    keywords: ["conferences", "meetings", "bookings"],
  },
  {
    id: "p-pending-forms",
    label: "Pending Forms",
    section: "Forms",
    path: "/p/forms/pending",
    icon: FileText,
    keywords: ["forms", "pending", "signatures"],
  },
  {
    id: "p-signed-forms",
    label: "Signed Forms",
    section: "Forms",
    path: "/p/forms/signed",
    icon: FileText,
    keywords: ["forms", "signed", "signatures"],
  },
  {
    id: "p-volunteer-opportunities",
    label: "Volunteer Opportunities",
    section: "Volunteers",
    path: "/p/volunteers/opportunities",
    icon: Heart,
    keywords: ["volunteers", "opportunities", "service"],
  },
  {
    id: "p-volunteer-signups",
    label: "My Volunteer Sign-ups",
    section: "Volunteers",
    path: "/p/volunteers/my-signups",
    icon: Heart,
    keywords: ["volunteers", "signups", "service"],
  },
  {
    id: "p-transport",
    label: "My Transport Route",
    section: "Services",
    path: "/p/transport/my-route",
    icon: Bus,
    keywords: ["transport", "bus", "routes"],
  },
  {
    id: "p-compare",
    label: "Compare Children",
    section: "Family",
    path: "/p/compare/overview",
    icon: BarChart2,
    keywords: ["compare", "children", "family", "progress"],
  },
  {
    id: "p-ai-assistant",
    label: "AI Assistant",
    section: "AI",
    path: "/p/ai-assistant/chat",
    icon: Bot,
    keywords: ["ai", "assistant", "chat", "parent"],
  },
  ...PARENT_FOOTER_APP_COMMANDS,
];

const INDIVIDUAL_COMMANDS: CommandItem[] = [
  {
    id: "i-home",
    label: "Workspace Overview",
    section: "Home",
    path: "/i/home/overview",
    icon: LayoutDashboard,
    keywords: ["home", "overview", "workspace", "dashboard"],
  },
  {
    id: "i-activity",
    label: "Activity Feed",
    section: "Home",
    path: "/i/home/activity",
    icon: Calendar,
    keywords: ["activity", "timeline", "history"],
  },
  {
    id: "i-today",
    label: "Today's Focus",
    section: "Home",
    path: "/i/home/today",
    icon: LayoutDashboard,
    keywords: ["today", "focus", "actions", "dashboard"],
  },
  {
    id: "i-insights",
    label: "Digital Twin Insights",
    section: "Home",
    path: "/i/home/insights",
    icon: LayoutDashboard,
    keywords: ["insights", "digital twin", "signals", "scores"],
  },
  {
    id: "i-recommendations",
    label: "AI Recommendations",
    section: "Home",
    path: "/i/home/recommendations",
    icon: MessageSquare,
    keywords: ["recommendations", "suggestions", "actions", "ai"],
  },
  {
    id: "i-timeline",
    label: "Workspace Timeline",
    section: "Home",
    path: "/i/home/timeline",
    icon: Calendar,
    keywords: ["timeline", "audit", "events", "history"],
  },
  {
    id: "i-notifications",
    label: "Notifications",
    section: "Home",
    path: "/i/home/notifications",
    icon: MessageSquare,
    keywords: ["notifications", "alerts", "updates"],
  },
  {
    id: "i-library",
    label: "Document Library",
    section: "Documents",
    path: "/i/documents/library",
    icon: FileText,
    keywords: ["documents", "library", "files", "notes"],
  },
  {
    id: "i-uploads",
    label: "Uploads",
    section: "Documents",
    path: "/i/documents/uploads",
    icon: FileText,
    keywords: ["upload", "ingest", "knowledge", "file"],
  },
  {
    id: "i-document-knowledge",
    label: "Knowledge Vault",
    section: "Documents",
    path: "/i/documents/knowledge",
    icon: BookOpen,
    keywords: ["knowledge", "vault", "documents", "chunks", "summaries"],
  },
  {
    id: "i-chat",
    label: "AI Assistant Chat",
    section: "AI Assistant",
    path: "/i/assistant/chat",
    icon: MessageSquare,
    keywords: ["ai", "assistant", "chat", "concierge"],
  },
  {
    id: "i-knowledge",
    label: "AI Knowledge",
    section: "AI Assistant",
    path: "/i/assistant/knowledge",
    icon: BookOpen,
    keywords: ["knowledge", "training", "embeddings", "sources"],
  },
  {
    id: "i-plan",
    label: "Plan Overview",
    section: "Billing",
    path: "/i/billing/plan",
    icon: CreditCard,
    keywords: ["billing", "plan", "subscription"],
  },
  {
    id: "i-history",
    label: "Billing History",
    section: "Billing",
    path: "/i/billing/history",
    icon: CreditCard,
    keywords: ["billing", "history", "invoices", "events"],
  },
  {
    id: "i-finance-clients",
    label: "Finance Clients",
    section: "Finance",
    path: "/i/finance/clients",
    icon: Users,
    keywords: ["finance", "clients", "customers", "billing"],
  },
  {
    id: "i-finance-invoices",
    label: "Finance Invoices",
    section: "Finance",
    path: "/i/finance/invoices",
    icon: FileText,
    keywords: ["finance", "invoices", "payments", "billing"],
  },
  {
    id: "i-finance-templates",
    label: "Finance Templates",
    section: "Finance",
    path: "/i/finance/templates",
    icon: FileText,
    keywords: ["finance", "templates", "email", "invoice"],
  },
  {
    id: "i-finance-import",
    label: "Finance Import",
    section: "Finance",
    path: "/i/finance/import",
    icon: FileText,
    keywords: ["finance", "import", "csv", "clients"],
  },
  {
    id: "i-finance-reports",
    label: "Finance Reports",
    section: "Finance",
    path: "/i/finance/reports",
    icon: LayoutDashboard,
    keywords: ["finance", "reports", "analytics", "revenue"],
  },
  {
    id: "i-tickets",
    label: "Support Tickets",
    section: "Support",
    path: "/i/support/tickets",
    icon: MessageSquare,
    keywords: ["support", "tickets", "help"],
  },
  {
    id: "i-help",
    label: "Help Center",
    section: "Support",
    path: "/i/support/help",
    icon: MessageSquare,
    keywords: ["help", "faq", "support"],
  },
  {
    id: "i-profile",
    label: "Profile",
    section: "Account",
    path: "/i/account/profile",
    icon: Settings,
    keywords: ["profile", "account", "settings"],
  },
  {
    id: "i-security",
    label: "Security",
    section: "Account",
    path: "/i/account/security",
    icon: Settings,
    keywords: ["security", "password", "account"],
  },
  ...INDIVIDUAL_FOOTER_APP_COMMANDS,
];

const PROVIDER_COMMANDS: CommandItem[] = [
  {
    id: "pv-overview",
    label: "Platform Overview",
    section: "Provider",
    path: "/pv/overview/dashboard",
    icon: LayoutDashboard,
    keywords: ["provider", "platform", "overview", "dashboard"],
  },
  {
    id: "pv-overview-alerts",
    label: "Platform Alerts",
    section: "Provider",
    path: "/pv/overview/alerts",
    icon: ShieldCheck,
    keywords: ["provider", "platform", "alerts", "risk"],
  },
  {
    id: "pv-overview-activity",
    label: "Platform Activity",
    section: "Provider",
    path: "/pv/overview/activity",
    icon: Activity,
    keywords: ["provider", "platform", "activity", "audit"],
  },
  {
    id: "pv-schools",
    label: "School Portfolio",
    section: "Provider",
    path: "/pv/schools/all",
    icon: Building2,
    keywords: ["schools", "customers", "organizations", "portfolio"],
  },
  {
    id: "pv-schools-lifecycle",
    label: "School Lifecycle",
    section: "Provider",
    path: "/pv/schools/lifecycle",
    icon: CreditCard,
    keywords: ["schools", "lifecycle", "onboarding", "retention"],
  },
  {
    id: "pv-schools-usage",
    label: "School Utilization",
    section: "Provider",
    path: "/pv/schools/usage",
    icon: TrendingUp,
    keywords: ["schools", "usage", "utilization", "adoption"],
  },
  {
    id: "pv-clients",
    label: "Client Directory",
    section: "Provider",
    path: "/pv/clients/directory",
    icon: Users,
    keywords: ["clients", "individuals", "users"],
  },
  {
    id: "pv-clients-individuals",
    label: "Individual Clients",
    section: "Provider",
    path: "/pv/clients/individuals",
    icon: UserRound,
    keywords: ["clients", "individuals", "users", "accounts"],
  },
  {
    id: "pv-clients-identity",
    label: "Client Identity",
    section: "Provider",
    path: "/pv/clients/identity",
    icon: ShieldCheck,
    keywords: ["clients", "identity", "security", "users"],
  },
  {
    id: "pv-billing-revenue",
    label: "Billing Revenue",
    section: "Provider",
    path: "/pv/billing/revenue",
    icon: CreditCard,
    keywords: ["billing", "revenue", "subscriptions"],
  },
  {
    id: "pv-billing",
    label: "Billing Invoices",
    section: "Provider",
    path: "/pv/billing/invoices",
    icon: CreditCard,
    keywords: ["billing", "invoices", "payments"],
  },
  {
    id: "pv-billing-reconciliation",
    label: "Payment Reconciliation",
    section: "Provider",
    path: "/pv/billing/reconciliation",
    icon: CreditCard,
    keywords: ["billing", "payments", "reconciliation", "refunds"],
  },
  {
    id: "pv-billing-plans",
    label: "Billing Plans",
    section: "Provider",
    path: "/pv/billing/plans",
    icon: Sparkles,
    keywords: ["billing", "plans", "subscriptions"],
  },
  {
    id: "pv-growth-funnel",
    label: "Growth Funnel",
    section: "Provider",
    path: "/pv/growth/funnel",
    icon: TrendingUp,
    keywords: ["growth", "funnel", "pipeline"],
  },
  {
    id: "pv-growth-sources",
    label: "Growth Sources",
    section: "Provider",
    path: "/pv/growth/sources",
    icon: Globe2,
    keywords: ["growth", "sources", "acquisition"],
  },
  {
    id: "pv-growth-trend",
    label: "Growth Trend",
    section: "Provider",
    path: "/pv/growth/trend",
    icon: Activity,
    keywords: ["growth", "trend", "analytics"],
  },
  {
    id: "pv-analytics-adoption",
    label: "Adoption Analytics",
    section: "Provider",
    path: "/pv/analytics/adoption",
    icon: BarChart2,
    keywords: ["analytics", "adoption", "usage"],
  },
  {
    id: "pv-analytics-revenue",
    label: "Revenue Analytics",
    section: "Provider",
    path: "/pv/analytics/revenue",
    icon: CreditCard,
    keywords: ["analytics", "revenue", "billing"],
  },
  {
    id: "pv-analytics-schools",
    label: "Top Schools Analytics",
    section: "Provider",
    path: "/pv/analytics/schools",
    icon: Building2,
    keywords: ["analytics", "schools", "top schools"],
  },
  {
    id: "pv-broadcasts-composer",
    label: "Broadcast Composer",
    section: "Provider",
    path: "/pv/broadcasts/composer",
    icon: Megaphone,
    keywords: ["broadcasts", "composer", "announcements"],
  },
  {
    id: "pv-broadcasts-history",
    label: "Broadcast History",
    section: "Provider",
    path: "/pv/broadcasts/history",
    icon: Activity,
    keywords: ["broadcasts", "history", "announcements"],
  },
  {
    id: "pv-support-tickets",
    label: "Support Queue",
    section: "Provider",
    path: "/pv/support/tickets",
    icon: LifeBuoy,
    keywords: ["support", "tickets", "queue"],
  },
  {
    id: "pv-support-resolution",
    label: "Support Resolution",
    section: "Provider",
    path: "/pv/support/resolution",
    icon: ShieldCheck,
    keywords: ["support", "resolution", "tickets"],
  },
  {
    id: "pv-compliance-overview",
    label: "Compliance Overview",
    section: "Provider",
    path: "/pv/compliance/overview",
    icon: ShieldCheck,
    keywords: ["compliance", "overview", "security"],
  },
  {
    id: "pv-compliance-reports",
    label: "Compliance Reports",
    section: "Provider",
    path: "/pv/compliance/reports",
    icon: Activity,
    keywords: ["compliance", "reports", "security"],
  },
  {
    id: "pv-jarvis-chat",
    label: "Jarvis AI Concierge",
    section: "Provider AI",
    path: "/pv/jarvis/chat",
    icon: Bot,
    keywords: ["jarvis", "ai", "concierge", "chat", "assistant", "provider"],
  },
  {
    id: "pv-jarvis-readiness",
    label: "Jarvis AI Readiness",
    section: "Provider AI",
    path: "/pv/jarvis/readiness",
    icon: Cpu,
    keywords: ["jarvis", "ai", "readiness", "runtime", "provider"],
  },
  {
    id: "pv-marketplace-modules",
    label: "Marketplace Modules",
    section: "Provider",
    path: "/pv/marketplace/modules",
    icon: Globe2,
    keywords: ["marketplace", "modules", "apps"],
  },
  {
    id: "pv-marketplace-featured",
    label: "Marketplace Showcase",
    section: "Provider",
    path: "/pv/marketplace/featured",
    icon: Sparkles,
    keywords: ["marketplace", "featured", "showcase"],
  },
  {
    id: "pv-settings-profile",
    label: "Provider Profile",
    section: "Provider",
    path: "/pv/settings/profile",
    icon: Settings,
    keywords: ["settings", "profile", "provider"],
  },
  {
    id: "pv-settings-theme",
    label: "Provider Theme",
    section: "Provider",
    path: "/pv/settings/theme",
    icon: Sparkles,
    keywords: ["settings", "theme", "appearance"],
  },
  {
    id: "pv-settings-integrations",
    label: "Provider Integrations",
    section: "Provider",
    path: "/pv/settings/integrations",
    icon: ShieldCheck,
    keywords: ["settings", "integrations", "provider"],
  },
  ...PROVIDER_FOOTER_APP_COMMANDS,
];

export function getCommandItemsForRole(userRole: StoredAuthRole | undefined): CommandItem[] {
  switch (userRole) {
    case "provider":
      return PROVIDER_COMMANDS;
    case "individual":
      return INDIVIDUAL_COMMANDS;
    case "teacher":
      return TEACHER_COMMANDS;
    case "student":
      return STUDENT_COMMANDS;
    case "parent":
      return PARENT_COMMANDS;
    case "admin":
    case "staff":
      return ADMIN_COMMANDS;
    default:
      return ADMIN_COMMANDS;
  }
}

// Fuzzy match

function fuzzyMatch(query: string, item: CommandItem): number {
  const q = query.toLowerCase();
  const label = item.label.toLowerCase();
  const section = item.section.toLowerCase();
  const keywords = item.keywords.join(" ").toLowerCase();
  const haystack = `${label} ${section} ${keywords}`;

  if (label === q) return 100;
  if (label.startsWith(q)) return 90;
  if (haystack.includes(q)) return 70;

  // Partial word matching
  const words = q.split(/\s+/);
  const matchedWords = words.filter((w) => haystack.includes(w));
  if (matchedWords.length === words.length) return 60;
  if (matchedWords.length > 0) return 30 + (matchedWords.length / words.length) * 30;

  return 0;
}

function groupCommandsBySection(items: CommandItem[]): CommandGroup[] {
  const groups: CommandGroup[] = [];
  const groupBySection = new Map<string, CommandGroup>();

  for (const item of items) {
    const existingGroup = groupBySection.get(item.section);
    if (existingGroup) {
      existingGroup.items.push(item);
      continue;
    }

    const nextGroup = { section: item.section, items: [item] };
    groupBySection.set(item.section, nextGroup);
    groups.push(nextGroup);
  }

  return groups;
}

function readStoredUserRole(): StoredAuthRole | undefined {
  return readStoredUser().role;
}

function useStoredUserRole(open: boolean) {
  const [userRole, setUserRole] = useState<StoredAuthRole | undefined>(readStoredUserRole);

  useEffect(() => {
    if (open) {
      setUserRole(readStoredUserRole());
    }
  }, [open]);

  return userRole;
}

function useCommandPaletteShortcut(open: boolean, setOpen: Dispatch<SetStateAction<boolean>>) {
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key === "k") {
        event.preventDefault();
        setOpen((previousOpen) => !previousOpen);
      }
      if (event.key === "Escape" && open) {
        event.preventDefault();
        setOpen(false);
      }
    }

    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, setOpen]);
}

function useResetCommandPaletteOnOpen(
  open: boolean,
  inputRef: RefObject<HTMLInputElement>,
  setQuery: Dispatch<SetStateAction<string>>,
  setSelectedIndex: Dispatch<SetStateAction<number>>,
) {
  useEffect(() => {
    if (!open) return;

    setQuery("");
    setSelectedIndex(0);
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [inputRef, open, setQuery, setSelectedIndex]);
}

function useScrollSelectedCommandIntoView(
  listRef: RefObject<HTMLDivElement>,
  selectedIndex: number,
) {
  useEffect(() => {
    if (selectedIndex < 0) return;

    const element = listRef.current?.querySelector("[data-selected='true']");
    element?.scrollIntoView({ block: "nearest" });
  }, [listRef, selectedIndex]);
}

interface CommandPaletteText {
  closeLabel: string;
  dialogLabel: string;
  emptyDescription: string;
  emptyTitle: string;
  escapeHint: string;
  goHint: string;
  navigateHint: string;
  resultCount: string;
  searchLabel: string;
  searchPlaceholder: string;
}

interface CommandPaletteDialogProps {
  grouped: CommandGroup[];
  inputRef: RefObject<HTMLInputElement>;
  listRef: RefObject<HTMLDivElement>;
  onClose: () => void;
  onExecute: (item: CommandItem) => void;
  onKeyDown: (event: ReactKeyboardEvent<HTMLInputElement>) => void;
  onQueryChange: (event: ChangeEvent<HTMLInputElement>) => void;
  query: string;
  selectedIndex: number;
  text: CommandPaletteText;
}

function CommandPaletteDialog({
  grouped,
  inputRef,
  listRef,
  onClose,
  onExecute,
  onKeyDown,
  onQueryChange,
  query,
  selectedIndex,
  text,
}: CommandPaletteDialogProps) {
  return (
    <div className="fixed inset-0 z-9999 flex items-start justify-center pt-[15vh]">
      <button
        type="button"
        aria-label={text.closeLabel}
        className="absolute inset-0 cursor-default bg-slate-900/40 backdrop-blur-md transition-all duration-300"
        tabIndex={-1}
        onClick={onClose}
      />
      <section
        aria-label={text.dialogLabel}
        aria-modal="true"
        className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-white/40 shadow-2xl glass-panel animate-slide-spring"
        role="dialog"
      >
        <CommandPaletteSearch
          inputRef={inputRef}
          onKeyDown={onKeyDown}
          onQueryChange={onQueryChange}
          query={query}
          text={text}
        />
        <CommandPaletteResults
          grouped={grouped}
          listRef={listRef}
          onExecute={onExecute}
          selectedIndex={selectedIndex}
          text={text}
        />
        <CommandPaletteFooter text={text} />
      </section>
    </div>
  );
}

interface CommandPaletteSearchProps {
  inputRef: RefObject<HTMLInputElement>;
  onKeyDown: (event: ReactKeyboardEvent<HTMLInputElement>) => void;
  onQueryChange: (event: ChangeEvent<HTMLInputElement>) => void;
  query: string;
  text: CommandPaletteText;
}

function CommandPaletteSearch({
  inputRef,
  onKeyDown,
  onQueryChange,
  query,
  text,
}: CommandPaletteSearchProps) {
  return (
    <div className="flex items-center gap-3 border-b border-white/30 bg-white/40 px-4 py-3">
      <Search className="h-5 w-5 shrink-0 text-indigo-500" aria-hidden="true" />
      <input
        ref={inputRef}
        type="text"
        value={query}
        aria-label={text.searchLabel}
        onChange={onQueryChange}
        onKeyDown={onKeyDown}
        placeholder={text.searchPlaceholder}
        className="flex-1 bg-transparent text-sm text-gray-900 outline-none placeholder-gray-400"
      />
      <kbd className="hidden items-center gap-0.5 rounded border border-gray-200 bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-400 sm:inline-flex">
        {text.escapeHint}
      </kbd>
    </div>
  );
}

interface CommandPaletteResultsProps {
  grouped: CommandGroup[];
  listRef: RefObject<HTMLDivElement>;
  onExecute: (item: CommandItem) => void;
  selectedIndex: number;
  text: CommandPaletteText;
}

function CommandPaletteResults({
  grouped,
  listRef,
  onExecute,
  selectedIndex,
  text,
}: CommandPaletteResultsProps) {
  let flatIndex = -1;

  return (
    <div ref={listRef} className="max-h-[50vh] overflow-y-auto p-2">
      {grouped.length === 0 ? (
        <CommandPaletteEmpty text={text} />
      ) : (
        grouped.map((group) => (
          <CommandPaletteGroup
            key={group.section}
            group={group}
            isSelected={(index) => index === selectedIndex}
            nextIndex={() => {
              flatIndex += 1;
              return flatIndex;
            }}
            onExecute={onExecute}
          />
        ))
      )}
    </div>
  );
}

interface CommandPaletteGroupProps {
  group: CommandGroup;
  isSelected: (index: number) => boolean;
  nextIndex: () => number;
  onExecute: (item: CommandItem) => void;
}

function CommandPaletteGroup({
  group,
  isSelected,
  nextIndex,
  onExecute,
}: CommandPaletteGroupProps) {
  return (
    <div className="mb-2 last:mb-0">
      <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-400">
        {group.section}
      </p>
      {group.items.map((item) => {
        const itemIndex = nextIndex();
        return (
          <CommandPaletteItem
            key={item.id}
            item={item}
            isSelected={isSelected(itemIndex)}
            onExecute={onExecute}
          />
        );
      })}
    </div>
  );
}

interface CommandPaletteItemProps {
  isSelected: boolean;
  item: CommandItem;
  onExecute: (item: CommandItem) => void;
}

function CommandPaletteItem({ isSelected, item, onExecute }: CommandPaletteItemProps) {
  const Icon = item.icon;

  return (
    <button
      type="button"
      data-selected={isSelected}
      onClick={() => onExecute(item)}
      className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-start transition-all duration-200 ${
        isSelected
          ? "scale-[0.98] border border-white/60 bg-white/80 text-indigo-700 shadow-md"
          : "text-slate-700 hover:bg-white/40"
      }`}
    >
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg shadow-sm ${
          isSelected ? "bg-indigo-100/80 text-indigo-600" : "bg-white/60 text-slate-500"
        }`}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="truncate text-sm font-medium">{item.label}</span>
    </button>
  );
}

function CommandPaletteEmpty({ text }: { text: CommandPaletteText }) {
  return (
    <div className="py-8 text-center">
      <Search className="mx-auto mb-2 h-8 w-8 text-gray-200" aria-hidden="true" />
      <p className="text-sm text-gray-400">{text.emptyTitle}</p>
      <p className="mt-0.5 text-xs text-gray-300">{text.emptyDescription}</p>
    </div>
  );
}

function CommandPaletteFooter({ text }: { text: CommandPaletteText }) {
  return (
    <div className="flex items-center justify-between border-t border-white/30 bg-white/20 px-4 py-2 backdrop-blur-md">
      <div className="flex items-center gap-3 text-[10px] font-medium text-slate-500">
        <span className="flex items-center gap-1">
          <kbd className="rounded border border-white/50 bg-white/80 px-1.5 py-0.5 font-bold text-slate-600 shadow-sm">
            Up/Down
          </kbd>
          {text.navigateHint}
        </span>
        <span className="flex items-center gap-1">
          <kbd className="rounded bg-gray-200 px-1 py-0.5 font-semibold text-gray-500">Enter</kbd>
          {text.goHint}
        </span>
      </div>
      <span className="text-[10px] text-gray-300">{text.resultCount}</span>
    </div>
  );
}

function useCommandPaletteData(open: boolean, query: string) {
  const userRole = useStoredUserRole(open);
  const commands = useMemo(() => getCommandItemsForRole(userRole), [userRole]);
  const filtered = useMemo(() => {
    if (!query.trim()) return commands;
    return commands
      .map((cmd) => ({ cmd, score: fuzzyMatch(query, cmd) }))
      .filter((result) => result.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((result) => result.cmd);
  }, [commands, query]);
  const grouped = useMemo(() => groupCommandsBySection(filtered), [filtered]);

  return { filtered, grouped };
}

function useCommandPaletteText(resultCount: number): CommandPaletteText {
  const { t } = useTranslation();

  return useMemo(
    () => ({
      closeLabel: t("command_palette.close", "Close command palette"),
      dialogLabel: t("command_palette.dialog", "Command palette"),
      emptyDescription: t("command_palette.empty_description", "Try different keywords"),
      emptyTitle: t("command_palette.empty_title", "No results found"),
      escapeHint: t("command_palette.escape", "ESC"),
      goHint: t("command_palette.go", "Go"),
      navigateHint: t("command_palette.navigate", "Navigate"),
      resultCount: t("command_palette.result_count", {
        count: resultCount,
        defaultValue: resultCount === 1 ? "{{count}} result" : "{{count}} results",
      }),
      searchLabel: t("command_palette.search_label", "Search commands"),
      searchPlaceholder: t(
        "command_palette.search_placeholder",
        "Search pages, actions, settings...",
      ),
    }),
    [resultCount, t],
  );
}

interface CommandPaletteActionsInput {
  filtered: CommandItem[];
  selectedIndex: number;
  setOpen: Dispatch<SetStateAction<boolean>>;
  setQuery: Dispatch<SetStateAction<string>>;
  setSelectedIndex: Dispatch<SetStateAction<number>>;
}

function useCommandPaletteActions({
  filtered,
  selectedIndex,
  setOpen,
  setQuery,
  setSelectedIndex,
}: CommandPaletteActionsInput) {
  const navigate = useNavigate();
  const executeCommand = useCallback(
    (item: CommandItem) => {
      setOpen(false);
      navigate(item.path);
    },
    [navigate, setOpen],
  );

  const handleKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLInputElement>) => {
      const selectedCommand = filtered[selectedIndex];
      if (event.key === "ArrowDown" && filtered.length > 0) {
        event.preventDefault();
        setSelectedIndex((index) => Math.min(index + 1, filtered.length - 1));
      } else if (event.key === "ArrowUp" && filtered.length > 0) {
        event.preventDefault();
        setSelectedIndex((index) => Math.max(index - 1, 0));
      } else if (event.key === "Enter" && selectedCommand) {
        event.preventDefault();
        executeCommand(selectedCommand);
      }
    },
    [filtered, selectedIndex, executeCommand, setSelectedIndex],
  );

  const handleQueryChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      setQuery(event.target.value);
      setSelectedIndex(0);
    },
    [setQuery, setSelectedIndex],
  );

  return {
    close: () => setOpen(false),
    executeCommand,
    handleKeyDown,
    handleQueryChange,
  };
}

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const { filtered, grouped } = useCommandPaletteData(open, query);
  const text = useCommandPaletteText(filtered.length);
  const actions = useCommandPaletteActions({
    filtered,
    selectedIndex,
    setOpen,
    setQuery,
    setSelectedIndex,
  });

  useCommandPaletteShortcut(open, setOpen);
  useResetCommandPaletteOnOpen(open, inputRef, setQuery, setSelectedIndex);
  useScrollSelectedCommandIntoView(listRef, selectedIndex);

  if (!open) return null;

  return (
    <CommandPaletteDialog
      grouped={grouped}
      inputRef={inputRef}
      listRef={listRef}
      onClose={actions.close}
      onExecute={actions.executeCommand}
      onKeyDown={actions.handleKeyDown}
      onQueryChange={actions.handleQueryChange}
      query={query}
      selectedIndex={selectedIndex}
      text={text}
    />
  );
}
