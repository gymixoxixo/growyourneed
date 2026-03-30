import {
  BookOpen,
  Calendar,
  CreditCard,
  FileText,
  GraduationCap,
  LayoutDashboard,
  MessageSquare,
  Search,
  Settings,
  Users,
} from "lucide-react";
import {
  ElementType,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import { readStoredUser } from "../lib/auth-session";

// ── Types ──────────────────────────────────────────────────────────────────

interface CommandItem {
  id: string;
  label: string;
  section: string;
  path: string;
  icon: ElementType;
  keywords: string[];
}

interface StoredUser {
  role?:
    | "provider"
    | "admin"
    | "teacher"
    | "student"
    | "parent"
    | "staff"
    | "individual";
}

// ── Route maps per role ────────────────────────────────────────────────────

const ADMIN_COMMANDS: CommandItem[] = [
  {
    id: "a-dash",
    label: "Dashboard Overview",
    section: "Dashboard",
    path: "/dashboard/overview",
    icon: LayoutDashboard,
    keywords: ["home", "overview", "stats"],
  },
  {
    id: "a-students",
    label: "Student Portal",
    section: "Students",
    path: "/student/learning",
    icon: GraduationCap,
    keywords: ["students", "learning", "portal"],
  },
  {
    id: "a-finance-budget",
    label: "Budget",
    section: "Finance",
    path: "/finance/budget",
    icon: CreditCard,
    keywords: ["budget", "finance", "money"],
  },
  {
    id: "a-finance-invoices",
    label: "Invoices",
    section: "Finance",
    path: "/finance/invoices",
    icon: FileText,
    keywords: ["invoices", "billing", "payments"],
  },
  {
    id: "a-finance-payroll",
    label: "Payroll",
    section: "Finance",
    path: "/finance/payroll",
    icon: CreditCard,
    keywords: ["payroll", "salary", "wages"],
  },
  {
    id: "a-finance-fees",
    label: "Fee Structures",
    section: "Finance",
    path: "/finance/fee-structures",
    icon: CreditCard,
    keywords: ["fees", "tuition", "structures"],
  },
  {
    id: "a-hr-dir",
    label: "Staff Directory",
    section: "HR & Staff",
    path: "/hr/directory",
    icon: Users,
    keywords: ["staff", "directory", "employees", "teachers"],
  },
  {
    id: "a-hr-attendance",
    label: "Staff Attendance",
    section: "HR & Staff",
    path: "/hr/attendance",
    icon: Users,
    keywords: ["attendance", "hr", "staff"],
  },
  {
    id: "a-hr-leave",
    label: "Leave Management",
    section: "HR & Staff",
    path: "/hr/leave",
    icon: Calendar,
    keywords: ["leave", "vacation", "absence"],
  },
  {
    id: "a-hr-recruit",
    label: "Recruitment",
    section: "HR & Staff",
    path: "/hr/recruitment",
    icon: Users,
    keywords: ["recruit", "hiring", "jobs"],
  },
  {
    id: "a-admissions",
    label: "Admissions Pipeline",
    section: "Admissions",
    path: "/admissions/pipeline",
    icon: Users,
    keywords: ["admissions", "applications", "pipeline"],
  },
  {
    id: "a-announce",
    label: "Announcements",
    section: "Platform",
    path: "/platform/announcements",
    icon: MessageSquare,
    keywords: ["announcements", "news", "notifications"],
  },
  {
    id: "a-courses",
    label: "Courses",
    section: "Academics",
    path: "/student/learning",
    icon: BookOpen,
    keywords: ["courses", "classes", "subjects"],
  },
  {
    id: "a-settings",
    label: "General Settings",
    section: "Settings",
    path: "/settings/general",
    icon: Settings,
    keywords: ["settings", "config", "preferences"],
  },
  {
    id: "a-settings-security",
    label: "Security Settings",
    section: "Settings",
    path: "/settings/security",
    icon: Settings,
    keywords: ["security", "password", "auth"],
  },
  {
    id: "a-settings-appearance",
    label: "Appearance",
    section: "Settings",
    path: "/settings/appearance",
    icon: Settings,
    keywords: ["appearance", "theme", "look"],
  },
  {
    id: "a-logs",
    label: "Activity Logs",
    section: "System",
    path: "/logs/allLogs",
    icon: FileText,
    keywords: ["logs", "audit", "activity", "history"],
  },
  {
    id: "a-analytics",
    label: "Analytics Overview",
    section: "Analytics",
    path: "/analytics/overview",
    icon: LayoutDashboard,
    keywords: ["analytics", "reports", "data"],
  },
  {
    id: "a-school-life",
    label: "School Calendar",
    section: "School Life",
    path: "/school-life/daily-life",
    icon: Calendar,
    keywords: ["calendar", "events", "school life"],
  },
  {
    id: "a-exams",
    label: "Exams",
    section: "School Life",
    path: "/school-life/exams",
    icon: FileText,
    keywords: ["exams", "tests", "assessment"],
  },
  {
    id: "a-library",
    label: "Library",
    section: "School Life",
    path: "/school-life/library",
    icon: BookOpen,
    keywords: ["library", "books", "reading"],
  },
  {
    id: "a-credentials",
    label: "Certificates",
    section: "Credentials",
    path: "/credentials/certificates",
    icon: GraduationCap,
    keywords: ["certificates", "diplomas", "credentials"],
  },
  {
    id: "a-ai",
    label: "Concierge AI Chat",
    section: "AI",
    path: "/ai/chat",
    icon: MessageSquare,
    keywords: ["ai", "chat", "concierge", "assistant"],
  },
];

const TEACHER_COMMANDS: CommandItem[] = [
  {
    id: "t-today",
    label: "Today's Dashboard",
    section: "Dashboard",
    path: "/t/today/overview",
    icon: LayoutDashboard,
    keywords: ["home", "today", "dashboard"],
  },
  {
    id: "t-classes",
    label: "My Classes",
    section: "Classes",
    path: "/t/my-classes/overview",
    icon: BookOpen,
    keywords: ["classes", "courses", "teaching"],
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
    id: "t-assignments",
    label: "Assignments",
    section: "Work",
    path: "/t/assignments/overview",
    icon: FileText,
    keywords: ["assignments", "homework", "tasks"],
  },
  {
    id: "t-grading",
    label: "Grade Entry",
    section: "Work",
    path: "/t/gradebook/grade-entry",
    icon: FileText,
    keywords: ["grades", "grading", "marks", "scores"],
  },
  {
    id: "t-attendance",
    label: "Take Attendance",
    section: "Work",
    path: "/t/attendance/take-attendance",
    icon: Users,
    keywords: ["attendance", "roll call", "present"],
  },
  {
    id: "t-students",
    label: "My Students",
    section: "Students",
    path: "/t/students/roster",
    icon: GraduationCap,
    keywords: ["students", "roster", "class list"],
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
    id: "t-reports",
    label: "Reports",
    section: "Reports",
    path: "/t/reports/overview",
    icon: FileText,
    keywords: ["reports", "analytics", "data"],
  },
  {
    id: "t-exams",
    label: "Exams",
    section: "Assessments",
    path: "/t/exams/list",
    icon: FileText,
    keywords: ["exams", "tests", "schedule"],
  },
  {
    id: "t-announce",
    label: "Announcements",
    section: "Communication",
    path: "/t/announcements/feed",
    icon: MessageSquare,
    keywords: ["announcements", "news"],
  },
  {
    id: "t-profile",
    label: "My Profile",
    section: "Account",
    path: "/t/profile/info",
    icon: Users,
    keywords: ["profile", "account", "settings"],
  },
];

const STUDENT_COMMANDS: CommandItem[] = [
  {
    id: "s-today",
    label: "Today's Dashboard",
    section: "Dashboard",
    path: "/s/today/overview",
    icon: LayoutDashboard,
    keywords: ["home", "today", "dashboard"],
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
    id: "s-grades",
    label: "My Grades",
    section: "Academics",
    path: "/s/grades/my-grades",
    icon: GraduationCap,
    keywords: ["grades", "marks", "scores", "results"],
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
    id: "s-attendance",
    label: "My Attendance",
    section: "Academics",
    path: "/s/attendance/my-attendance",
    icon: Users,
    keywords: ["attendance", "present", "absent"],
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
    id: "s-courses",
    label: "My Courses",
    section: "Academics",
    path: "/s/courses/enrolled",
    icon: BookOpen,
    keywords: ["courses", "subjects", "enrolled"],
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
    path: "/s/library/catalog",
    icon: BookOpen,
    keywords: ["library", "books", "reading"],
  },
  {
    id: "s-profile",
    label: "My Profile",
    section: "Account",
    path: "/s/profile/info",
    icon: Users,
    keywords: ["profile", "account", "settings"],
  },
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
    id: "p-grades",
    label: "Grades",
    section: "Academics",
    path: "/p/grades/all-grades",
    icon: GraduationCap,
    keywords: ["grades", "marks", "results", "scores"],
  },
  {
    id: "p-attendance",
    label: "Attendance",
    section: "Academics",
    path: "/p/attendance/summary",
    icon: Users,
    keywords: ["attendance", "present", "absent"],
  },
  {
    id: "p-assignments",
    label: "Assignments",
    section: "Academics",
    path: "/p/assignments/pending",
    icon: FileText,
    keywords: ["assignments", "homework"],
  },
  {
    id: "p-fees",
    label: "Fees & Payments",
    section: "Finance",
    path: "/p/fees/outstanding",
    icon: CreditCard,
    keywords: ["fees", "payments", "billing", "tuition"],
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
    id: "p-announce",
    label: "Announcements",
    section: "Information",
    path: "/p/announcements/feed",
    icon: MessageSquare,
    keywords: ["announcements", "news"],
  },
  {
    id: "p-exams",
    label: "Exams",
    section: "Academics",
    path: "/p/exams/schedule",
    icon: FileText,
    keywords: ["exams", "tests", "schedule"],
  },
  {
    id: "p-transport",
    label: "Transport",
    section: "Services",
    path: "/p/transport/routes",
    icon: Users,
    keywords: ["transport", "bus", "routes"],
  },
  {
    id: "p-profile",
    label: "My Profile",
    section: "Account",
    path: "/p/profile/info",
    icon: Users,
    keywords: ["profile", "account", "settings"],
  },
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
    id: "pv-schools",
    label: "Schools",
    section: "Provider",
    path: "/pv/schools/all",
    icon: Users,
    keywords: ["schools", "customers", "organizations"],
  },
  {
    id: "pv-clients",
    label: "Consumers & Users",
    section: "Provider",
    path: "/pv/clients/directory",
    icon: Users,
    keywords: ["clients", "individuals", "users"],
  },
  {
    id: "pv-billing",
    label: "Platform Billing",
    section: "Provider",
    path: "/pv/billing/invoices",
    icon: CreditCard,
    keywords: ["billing", "revenue", "subscriptions"],
  },
];

// ── Fuzzy match ────────────────────────────────────────────────────────────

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
  if (matchedWords.length > 0)
    return 30 + (matchedWords.length / words.length) * 30;

  return 0;
}

// ── Component ──────────────────────────────────────────────────────────────

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Determine user role from localStorage
  const userRole = useMemo<StoredUser["role"]>(() => {
    return readStoredUser().role as StoredUser["role"] | undefined;
  }, [open]); // re-read when palette opens

  // Build command list based on role
  const commands = useMemo<CommandItem[]>(() => {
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
  }, [userRole]);

  // Filter commands based on query
  const filtered = useMemo(() => {
    if (!query.trim()) return commands;
    return commands
      .map((cmd) => ({ cmd, score: fuzzyMatch(query, cmd) }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((r) => r.cmd);
  }, [commands, query]);

  // Group by section
  const grouped = useMemo(() => {
    const groups: { section: string; items: CommandItem[] }[] = [];
    const seen = new Set<string>();
    for (const item of filtered) {
      if (!seen.has(item.section)) {
        seen.add(item.section);
        groups.push({ section: item.section, items: [] });
      }
      groups.find((g) => g.section === item.section)!.items.push(item);
    }
    return groups;
  }, [filtered]);

  // Keyboard shortcut: Ctrl+K / Cmd+K
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
      if (e.key === "Escape" && open) {
        e.preventDefault();
        setOpen(false);
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open]);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  // Scroll selected item into view
  useEffect(() => {
    const el = listRef.current?.querySelector("[data-selected='true']");
    el?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  const executeCommand = useCallback(
    (item: CommandItem) => {
      setOpen(false);
      navigate(item.path);
    },
    [navigate],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((i) => Math.min(i + 1, filtered.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(i - 1, 0));
      } else if (e.key === "Enter" && filtered[selectedIndex]) {
        e.preventDefault();
        executeCommand(filtered[selectedIndex]);
      }
    },
    [filtered, selectedIndex, executeCommand],
  );

  if (!open) return null;

  let flatIndex = -1;

  return (
    <div
      className="fixed inset-0 z-9999 flex items-start justify-center pt-[15vh]"
      onClick={() => setOpen(false)}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-md transition-all duration-300" />

      {/* Palette */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg glass-panel rounded-2xl shadow-2xl overflow-hidden animate-slide-spring border border-white/40"
      >
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-white/30 bg-white/40">
          <Search className="w-5 h-5 text-indigo-500 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search pages, actions, settings..."
            className="flex-1 text-sm text-gray-900 placeholder-gray-400 outline-none bg-transparent"
          />
          <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold text-gray-400 bg-gray-100 border border-gray-200 rounded">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div ref={listRef} className="max-h-[50vh] overflow-y-auto p-2">
          {grouped.length === 0 ? (
            <div className="py-8 text-center">
              <Search className="w-8 h-8 text-gray-200 mx-auto mb-2" />
              <p className="text-sm text-gray-400">No results found</p>
              <p className="text-xs text-gray-300 mt-0.5">
                Try different keywords
              </p>
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.section} className="mb-2 last:mb-0">
                <p className="px-3 py-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  {group.section}
                </p>
                {group.items.map((item) => {
                  flatIndex++;
                  const isSelected = flatIndex === selectedIndex;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      data-selected={isSelected}
                      onClick={() => executeCommand(item)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-start transition-all duration-200 cursor-pointer ${
                        isSelected
                          ? "bg-white/80 text-indigo-700 shadow-md scale-[0.98] border border-white/60"
                          : "text-slate-700 hover:bg-white/40"
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 shadow-sm ${
                          isSelected ? "bg-indigo-100/80 text-indigo-600" : "bg-white/60 text-slate-500"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-medium truncate">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer hint */}
        <div className="flex items-center justify-between px-4 py-2 border-t border-white/30 bg-white/20 backdrop-blur-md">
          <div className="flex items-center gap-3 text-[10px] text-slate-500 font-medium">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-white/80 shadow-sm border border-white/50 rounded text-slate-600 font-bold">
                ↑↓
              </kbd>
              Navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1 py-0.5 bg-gray-200 rounded text-gray-500 font-semibold">
                ↵
              </kbd>
              Go
            </span>
          </div>
          <span className="text-[10px] text-gray-300">
            {filtered.length} result{filtered.length !== 1 ? "s" : ""}
          </span>
        </div>
      </div>
    </div>
  );
}
