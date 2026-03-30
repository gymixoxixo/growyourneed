import {
  Activity,
  AlertCircle,
  Award,
  BarChart2,
  Bell,
  Book,
  BookOpen,
  Brain,
  Briefcase,
  Building,
  Building2,
  Bus,
  Calendar,
  CheckCircle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Clock,
  Contact,
  CreditCard,
  Database,
  DollarSign,
  Download,
  FileBadge,
  FileText,
  Filter,
  Globe,
  GraduationCap,
  Grid,
  Headphones,
  Heart,
  Home,
  Inbox,
  LayoutDashboard,
  List,
  LogOut,
  MessageSquare,
  MonitorPlay,
  Package,
  Palette,
  PersonStanding,
  PieChart,
  Plus,
  Puzzle,
  Receipt,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Star,
  Target,
  Trophy,
  TrendingUp,
  User,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  Webhook,
} from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";

import NotificationDrawer from "./components/NotificationDrawer";
import apiClient from "./lib/api-client";
import { clearAuthSession, readAuthToken, readStoredUser } from "./lib/auth-session";
import {
  getDefaultRouteForUser,
  type StoredAuthUser,
} from "./lib/auth-routing";
import { applyAppearanceVars } from "./pages/admin-school/SettingsPage/Appearance";
import type { SearchResultItem } from "./types";

/* ── Lazy-loaded page modules (code-split per route) ── */
const AcademicYears = lazy(() => import("./pages/admin-school/AcademicYears"));
const ActivityLogs = lazy(() => import("./pages/admin-school/ActivityLogs"));
const AdminOps = lazy(() => import("./pages/admin-school/AdminOps"));
const Admissions = lazy(() => import("./pages/admin-school/Admissions"));
const ConciergeAI = lazy(() => import("./pages/admin-school/ConciergeAI"));
const Credentials = lazy(() => import("./pages/admin-school/Credentials"));
const Dashboard = lazy(() => import("./pages/admin-school/Dashboard"));
const Finance = lazy(() => import("./pages/admin-school/Finance"));
const Hostel = lazy(() => import("./pages/admin-school/Hostel"));
const HRStaff = lazy(() => import("./pages/admin-school/HRStaff"));
const LoginPage = lazy(() => import("./pages/admin-school/Login"));
const OAuthCallbackPage = lazy(
  () => import("./pages/individual/OAuthCallback"),
);
const ResetPasswordPage = lazy(
  () => import("./pages/admin-school/ResetPassword"),
);
const ProfilePage = lazy(() => import("./pages/admin-school/Profile"));
const SchoolLife = lazy(() => import("./pages/admin-school/SchoolLife"));
const SettingsPage = lazy(() => import("./pages/admin-school/SettingsPage"));
const StudentPortal = lazy(() => import("./pages/admin-school/StudentPortal"));
const TeacherCockpit = lazy(
  () => import("./pages/admin-school/TeacherCockpit"),
);
const ParentApp = lazy(() => import("./pages/parent/ParentApp"));
const StudentApp = lazy(() => import("./pages/student/StudentApp"));
const TeacherApp = lazy(() => import("./pages/teacher/TeacherApp"));
const AnalyticsDashboard = lazy(
  () => import("./pages/admin-school/Analytics"),
);
const ProviderApp = lazy(() => import("./pages/provider/ProviderApp"));
const IndividualApp = lazy(() => import("./pages/individual/IndividualApp"));

function PageLoader() {
  return (
    <div className="flex items-center justify-center h-full w-full 
    
    
    
    
    
    ">
      <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
    </div>
  );
}

const pageToPathMap: Record<string, string> = {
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
};

const headerButtonsConfig: Record<
  string,
  { icon: React.ElementType; label: string; key: string }[]
> = {
  Dashboard: [{ icon: LayoutDashboard, label: "Overview", key: "overview" }],
  "Platform Core": [
    { icon: Contact, label: "User Profiles", key: "profiles" },
    { icon: Building, label: "Facilities", key: "facilities" },
    { icon: Bell, label: "Announcements", key: "announcements" },
    { icon: Package, label: "Inventory", key: "media" },
    { icon: Bus, label: "Transportation", key: "transportation" },
    { icon: ClipboardList, label: "Forms", key: "forms" },
    { icon: GraduationCap, label: "Alumni", key: "alumni" },
    { icon: FileBadge, label: "ID Cards", key: "id-cards" },
    { icon: Package, label: "Assets", key: "assets" },
    { icon: DollarSign, label: "Donations", key: "donations" },
    { icon: ShieldCheck, label: "Compliance", key: "compliance" },
    { icon: Heart, label: "Volunteer Hours", key: "volunteer-hours" },
  ],
  Finance: [
    { icon: Wallet, label: "Budget", key: "budget" },
    { icon: Receipt, label: "Invoices", key: "invoices" },
    { icon: DollarSign, label: "Payroll", key: "payroll" },
    { icon: PieChart, label: "Reports", key: "reports" },
    { icon: FileText, label: "Fee Structures", key: "fee-structures" },
    { icon: Trophy, label: "Fundraising", key: "fundraising" },
    { icon: CreditCard, label: "Payments", key: "payments" },
  ],
  "HR & Staff": [
    { icon: Users, label: "Directory", key: "directory" },
    { icon: UserCheck, label: "Attendance", key: "attendance" },
    { icon: Calendar, label: "Leave", key: "leave" },
    { icon: Briefcase, label: "Recruitment", key: "recruitment" },
    { icon: GraduationCap, label: "Professional Dev", key: "professional-dev" },
    { icon: Star, label: "Reviews", key: "reviews" },
  ],
  Admissions: [
    { icon: Inbox, label: "Pipeline", key: "pipeline" },
    { icon: ClipboardList, label: "Process", key: "process" },
    { icon: GraduationCap, label: "Enrollment", key: "enroll" },
    { icon: Filter, label: "Enrollment Funnel", key: "enrollment-funnel" },
  ],
  "Student Portal": [
    { icon: GraduationCap, label: "Learning", key: "learning" },
    { icon: Heart, label: "Growth & Support", key: "growth" },
    { icon: AlertCircle, label: "At-Risk", key: "at-risk" },
    { icon: BookOpen, label: "IEP", key: "iep" },
    { icon: Activity, label: "Medical", key: "medical" },
  ],
  "Teacher Cockpit": [
    { icon: MonitorPlay, label: "Classes", key: "classes" },
    { icon: Book, label: "Assignments", key: "assignments" },
    { icon: ClipboardList, label: "Grading", key: "grading" },
    { icon: MessageSquare, label: "Messages", key: "messages" },
    { icon: Calendar, label: "Timetable", key: "timetable" },
  ],
  Credentials: [
    { icon: FileBadge, label: "Certificates", key: "certificates" },
    { icon: Shield, label: "Verification", key: "verification" },
    { icon: Award, label: "Badges", key: "badges" },
    { icon: CheckCircle, label: "Approvals", key: "approvals" },
  ],

  "Activity Logs": [
    { icon: List, label: "All Logs", key: "allLogs" },
    { icon: Clock, label: "Recent", key: "recent" },
    { icon: Filter, label: "Filter", key: "filter" },
    { icon: Download, label: "Export", key: "export" },
  ],
  Settings: [
    { icon: Settings, label: "General", key: "general" },
    { icon: ShieldCheck, label: "Security", key: "security" },
    { icon: Database, label: "Data", key: "data" },
    { icon: Globe, label: "Localization", key: "localization" },
    { icon: Palette, label: "Appearance", key: "appearance" },
    { icon: Bell, label: "Notifications", key: "notifications" },
    { icon: Grid, label: "Standards", key: "standards-config" },
    { icon: Webhook, label: "Webhooks", key: "webhooks" },
    { icon: Puzzle, label: "Modules", key: "modules" },
  ],
  "Concierge AI": [
    { icon: MessageSquare, label: "Chat", key: "chat" },
    { icon: FileText, label: "Documents", key: "documents" },
    { icon: Brain, label: "Training", key: "training" },
  ],

  "School Life": [
    { icon: Calendar, label: "Daily Life", key: "daily-life" },
    { icon: Target, label: "Strategic", key: "strategic" },
    { icon: ClipboardList, label: "Exams", key: "exams" },
    { icon: BookOpen, label: "Library", key: "library" },
    { icon: Users, label: "Collaboration", key: "collaboration" },
    { icon: UserCheck, label: "Substitutes", key: "substitutes" },
  ],
  "Academic Years": [
    { icon: Calendar, label: "Years", key: "years" },
    { icon: Activity, label: "Rollover", key: "rollover" },
  ],
  Hostel: [
    { icon: Building, label: "Rooms", key: "rooms" },
    { icon: Users, label: "Allocations", key: "allocations" },
  ],
  "SaaS Admin": [
    { icon: Building2, label: "Schools", key: "schools" },
    { icon: BarChart2, label: "Stats", key: "stats" },
    { icon: CreditCard, label: "Billing", key: "billing" },
  ],
  Analytics: [
    { icon: TrendingUp, label: "Overview", key: "overview" },
    { icon: DollarSign, label: "Finance", key: "finance" },
    { icon: GraduationCap, label: "Students", key: "students" },
    { icon: Users, label: "Staff", key: "staff" },
    { icon: BookOpen, label: "Academic", key: "academic" },
  ],
};

export default function App() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  // Set document direction based on language
  useEffect(() => {
    document.dir = i18n.language === "ar" ? "rtl" : "ltr";
  }, [i18n.language]);

  // Load and apply appearance settings
  useEffect(() => {
    const token = readAuthToken();
    if (!token) return;
    apiClient
      .get("/settings/appearance")
      .then((res) => {
        if (res.data?.data) applyAppearanceVars(res.data.data);
      })
      .catch(() => {
        /* Appearance loading is non-critical */
      });
  }, []);

  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const activePage = useMemo(() => {
    const segment = location.pathname.split("/").filter(Boolean)[0];
    const entry = Object.entries(pageToPathMap).find(([, p]) => p === segment);
    return entry?.[0] || "Dashboard";
  }, [location.pathname]);

  const activeSubPage = useMemo(() => {
    const parts = location.pathname.split("/").filter(Boolean);
    if (parts.length > 1) {
      const btn = headerButtonsConfig[activePage]?.find(
        (b) => b.key === parts[1],
      );
      if (btn) return btn.label;
    }
    return headerButtonsConfig[activePage]?.[0]?.label || "";
  }, [location.pathname, activePage]);
  const [showBottomIcons, setShowBottomIcons] = useState(false);
  const [isNotificationDrawerOpen, setIsNotificationDrawerOpen] =
    useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const profileDropdownRef = useRef<HTMLDivElement>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clear search timer on unmount
  useEffect(() => {
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, []);

  // Close profile dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        profileDropdownRef.current &&
        !profileDropdownRef.current.contains(e.target as Node)
      ) {
        setProfileDropdownOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    if (profileDropdownOpen || searchOpen)
      document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [profileDropdownOpen, searchOpen]);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    if (value.trim().length < 2) {
      setSearchResults([]);
      setSearchOpen(false);
      return;
    }
    searchTimerRef.current = setTimeout(() => {
      apiClient
        .get("/search", { params: { q: value.trim() } })
        .then((res) => {
          setSearchResults(res.data?.data || []);
          setSearchOpen(true);
        })
        .catch(() => {
          setSearchResults([]);
        });
    }, 300);
  };

  const isAuthenticated = !!readAuthToken();
  const storedUser = useMemo<StoredAuthUser>(() => {
    return readStoredUser();
  }, [isAuthenticated]);
  const userName = storedUser.name || storedUser.email || "User";
  const userInitials = userName
    .split(" ")
    .map((w: string) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  if (!isAuthenticated) {
    return (
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/auth/callback" element={<OAuthCallbackPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Suspense>
    );
  }

  // Teacher portal — completely separate layout
  if (location.pathname.split("/")[1] === "t") {
    if (storedUser.role !== "teacher" && storedUser.role !== "admin") {
      return <Navigate to={getDefaultRouteForUser(storedUser)} replace />;
    }
    return (
      <Suspense fallback={<PageLoader />}>
        <TeacherApp />
      </Suspense>
    );
  }

  // Student portal — completely separate layout
  if (location.pathname.split("/")[1] === "s") {
    if (storedUser.role !== "student") {
      return <Navigate to={getDefaultRouteForUser(storedUser)} replace />;
    }
    return (
      <Suspense fallback={<PageLoader />}>
        <StudentApp />
      </Suspense>
    );
  }

  // Parent portal — completely separate layout
  if (location.pathname.split("/")[1] === "p") {
    if (storedUser.role !== "parent") {
      return <Navigate to={getDefaultRouteForUser(storedUser)} replace />;
    }
    return (
      <Suspense fallback={<PageLoader />}>
        <ParentApp />
      </Suspense>
    );
  }

  const handlePageChange = (pageLabel: string) => {
    const pagePath = pageToPathMap[pageLabel];
    const firstKey = headerButtonsConfig[pageLabel]?.[0]?.key || "";
    navigate(`/${pagePath}/${firstKey}`);
  };

  const handleSubPageChange = (key: string) => {
    navigate(`/${pageToPathMap[activePage]}/${key}`);
  };

  // Provider portal — super admins only
  if (location.pathname.startsWith("/pv")) {
    if (storedUser.role !== "provider") {
      return <Navigate to={getDefaultRouteForUser(storedUser)} replace />;
    }
    return (
      <Suspense fallback={<PageLoader />}>
        <ProviderApp />
      </Suspense>
    );
  }

  if (location.pathname.startsWith("/i")) {
    if (storedUser.role !== "individual") {
      return <Navigate to={getDefaultRouteForUser(storedUser)} replace />;
    }
    return (
      <Suspense fallback={<PageLoader />}>
        <IndividualApp />
      </Suspense>
    );
  }

  if (storedUser.role === "individual") {
    return <Navigate to="/i/home/overview" replace />;
  }

  if (storedUser.role === "provider") {
    return <Navigate to="/pv/overview/dashboard" replace />;
  }

  return (
    <div
      className="flex flex-col h-screen font-sans overflow-hidden text-sm md:text-base relative"
      style={{
        backgroundColor: "transparent",
      }}
    >
      <div className="bg-mesh-light"><div className="bg-dot-pattern"></div></div>

      {/* Skip to content link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-200 focus:top-2 focus:inset-s-2 focus:px-4 focus:py-2 focus:text-white focus:rounded-lg focus:text-sm focus:font-semibold"
        style={{ backgroundColor: "var(--app-primary, #4F46E5)" }}
      >
        Skip to main content
      </a>
      {/* Top Header Area — full width */}
      <header className="px-2 md:px-1 pt-2 md:pt-1 pb-2 md:pb-4 shrink-0 relative z-20">
        <div
          className="rounded-2xl md:rounded-3xl p-2 md:p-3 flex flex-row justify-between items-center gap-2 md:gap-4 glass-header"
          style={{
            color: "var(--app-header-text, #1e73eb)",
          }}
        >
          {/* Top Nav Pill */}
          <nav
            aria-label="Sub navigation"
            className="flex rounded-xl md:rounded-2xl text-white/70 overflow-x-auto no-scrollbar shadow-sm w-fit shrink-0"
            role="tablist"
            style={{
              backgroundColor: "var(--app-subnav-bg, #1e3a5f)",
              color: "var(--app-subnav-text, #FFFFFF)",
            }}
          >
            {headerButtonsConfig[activePage]?.map((btn, idx) => {
              const isActive =
                activeSubPage === btn.label || (!activeSubPage && idx === 0);
              return (
                  <button
                  key={idx}
                  onClick={() => handleSubPageChange(btn.key)}
                  role="tab"
                  aria-selected={isActive}
                  className={`btn-magnetic flex items-center gap-0.5 sm:gap-1 md:gap-1.5 px-1.5 sm:px-2 md:px-2.5 xl:px-3 py-1 sm:py-1.5 md:py-2 transition-colors whitespace-nowrap text-white font-medium cursor-pointer ${isActive ? "bg-white/20 shadow-inner rounded-md" : "hover:bg-white/10"}`}
                >
                  <btn.icon
                    className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-[10px] sm:text-xs md:text-sm">
                    {btn.label}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Right: Search, Bell, Profile */}
          <div className="flex items-center gap-2 sm:gap-3 xl:gap-4 shrink-0">
            {/* Search */}
            <div className="relative" ref={searchRef}>
              <Search
                className="absolute inset-s-2 sm:inset-s-3 top-1/2 -translate-y-1/2 text-gray-400 w-3 h-3 sm:w-3.5 sm:h-3.5 xl:w-4 xl:h-4"
                aria-hidden="true"
              />
              <input
                type="text"
                placeholder={t("common.search")}
                aria-label="Search"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="ps-6 sm:ps-8 xl:ps-10 pe-2 sm:pe-3 py-1 sm:py-1.5 xl:py-2 rounded-full border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 w-20 sm:w-28 lg:w-36 xl:w-56 text-[10px] sm:text-xs xl:text-sm shadow-sm transition-all"
              />
              {searchOpen && searchResults.length > 0 && (
                <div className="absolute inset-s-0 top-full mt-1 w-72 bg-white rounded-xl shadow-lg border border-gray-100 py-1 z-50 max-h-80 overflow-y-auto">
                  {searchResults.map((r) => (
                    <button
                      key={`${r.type}-${r.id}`}
                      className="w-full text-start px-4 py-2.5 hover:bg-gray-50 flex items-center gap-3 cursor-pointer"
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery("");
                        if (r.path) navigate(r.path);
                      }}
                    >
                      <span className="text-[10px] font-semibold uppercase text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">
                        {r.type}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {r.name}
                        </p>
                        {r.email && (
                          <p className="text-xs text-gray-500 truncate">
                            {r.email}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {searchOpen &&
                searchResults.length === 0 &&
                searchQuery.length >= 2 && (
                  <div className="absolute inset-s-0 top-full mt-1 w-72 bg-white rounded-xl shadow-lg border border-gray-100 py-4 z-50 text-center text-sm text-gray-500">
                    {t("common.no_results")}
                  </div>
                )}
            </div>
            {/* Bell */}
            <button
              onClick={() => setIsNotificationDrawerOpen(true)}
              aria-label="Open notifications"
              className="relative text-gray-500 hover:text-gray-700 cursor-pointer"
            >
              <Bell className="w-4 h-4 xl:w-5 xl:h-5" aria-hidden="true" />
              <span
                className="absolute -top-0.5 -inset-e-0.5 w-1.5 h-1.5 xl:w-2 xl:h-2 bg-red-500 rounded-full border-2 border-[#F4F5F7]"
                aria-label="New notifications available"
              ></span>
            </button>
            {/* Profile Dropdown */}
            <div className="relative" ref={profileDropdownRef}>
              <button
                onClick={() => setProfileDropdownOpen((prev) => !prev)}
                aria-haspopup="true"
                aria-expanded={profileDropdownOpen}
                aria-label="User menu"
                className="flex items-center gap-2 cursor-pointer"
              >
                <div
                  className="w-7 h-7 xl:w-8 xl:h-8 rounded-full text-white flex items-center justify-center text-xs xl:text-sm font-bold shadow-sm"
                  style={{ backgroundColor: "var(--app-primary, #4F46E5)" }}
                >
                  {userInitials}
                </div>
                <span className="text-xs xl:text-sm font-medium text-gray-700 hidden xl:block">
                  {userName}
                </span>
                <ChevronDown
                  className={`w-3 h-3 xl:w-4 xl:h-4 text-gray-500 hidden xl:block transition-transform ${profileDropdownOpen ? "rotate-180" : ""}`}
                />
              </button>

              {profileDropdownOpen && (
                <div
                  role="menu"
                  aria-label="User menu"
                  className="absolute inset-e-0 top-full mt-2 w-56 bg-white rounded-xl shadow-lg border border-gray-100 py-1 z-100"
                >
                  {/* User Info */}
                  <div className="px-4 py-3 border-b border-gray-100">
                    <p className="text-sm font-semibold text-gray-900 truncate">
                      {userName}
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      {storedUser.email || ""}
                    </p>
                    {storedUser.role && (
                      <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-medium rounded-full bg-indigo-50 text-indigo-600 capitalize">
                        {storedUser.role}
                      </span>
                    )}
                  </div>
                  {/* Menu Items */}
                  <button
                    role="menuitem"
                    onClick={() => {
                      setProfileDropdownOpen(false);
                      navigate("/profile");
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
                  >
                    <User
                      className="w-4 h-4 text-gray-400"
                      aria-hidden="true"
                    />
                    {t("nav.profile")}
                  </button>
                  <button
                    role="menuitem"
                    onClick={() => {
                      setProfileDropdownOpen(false);
                      navigate("/settings");
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
                  >
                    <Settings
                      className="w-4 h-4 text-gray-400"
                      aria-hidden="true"
                    />
                    {t("nav.settings")}
                  </button>
                  <div
                    className="border-t border-gray-100 my-1"
                    role="separator"
                  />
                  <button
                    role="menuitem"
                    onClick={() => {
                      setProfileDropdownOpen(false);
                      clearAuthSession();
                      navigate("/login");
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    {t("nav.logout")}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Content + Sidebar Row */}
      <div className="flex flex-1 min-h-0">
        {/* Left/Main Area (content + bottom bar) */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <main
            id="main-content"
            className="flex-1 flex flex-col relative min-w-0 min-h-0"
          >
            {/* Main Content Area */}
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route
                  path="/"
                  element={<Navigate to="/dashboard/overview" replace />}
                />
                <Route path="/dashboard/*" element={<Dashboard />} />
                <Route path="/platform/*" element={<AdminOps />} />
                <Route path="/finance/*" element={<Finance />} />
                <Route path="/hr/*" element={<HRStaff />} />
                <Route path="/admissions/*" element={<Admissions />} />
                <Route path="/student/*" element={<StudentPortal />} />
                <Route path="/teacher/*" element={<TeacherCockpit />} />
                <Route path="/credentials/*" element={<Credentials />} />
                <Route path="/logs/*" element={<ActivityLogs />} />
                <Route path="/settings/*" element={<SettingsPage />} />
                <Route path="/ai/*" element={<ConciergeAI />} />
                <Route path="/school-life/*" element={<SchoolLife />} />
                <Route path="/academic-years/*" element={<AcademicYears />} />
                <Route path="/hostel/*" element={<Hostel />} />
                <Route path="/analytics/*" element={<AnalyticsDashboard />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route
                  path="*"
                  element={<div className="p-8">Page Not Found</div>}
                />
              </Routes>
            </Suspense>
          </main>

          {/* Bottom Bar — inside left column, below content */}
          <div className="ps-1 md:ps-2 pe-2 md:pe-3 pb-1 md:pb-1.5 pt-2 md:pt-4 shrink-0 z-20">
            <div
              className="rounded-xl md:rounded-2xl shadow-sm px-1.5 py-1 md:px-2 md:py-1 xl:px-3 xl:py-1.5 flex flex-row items-center justify-between gap-2 md:gap-3 w-full"
              style={{
                backgroundColor: "var(--app-footer-bg, #FFFFFF)",
                color: "var(--app-footer-text, #6B7280)",
              }}
            >
              <div className="flex items-center gap-1.5 md:gap-3 xl:gap-6 overflow-x-auto no-scrollbar max-w-[60%] md:max-w-none">
                {/* Blue square button */}
                  <button
                  onClick={() => setShowBottomIcons(!showBottomIcons)}
                  aria-label={
                    showBottomIcons
                      ? "Hide quick actions"
                      : "Show quick actions"
                  }
                  aria-expanded={showBottomIcons}
                  className="btn-magnetic w-7 h-7 md:w-8 md:h-8 xl:w-9 xl:h-9 rounded-md md:rounded-lg flex items-center justify-center text-white shadow-md glow-primary cursor-pointer"
                  style={{ backgroundColor: "var(--app-primary, #4F46E5)" }}
                >
                  {showBottomIcons ? (
                    <ChevronUp
                      className="w-3.5 h-3.5 md:w-4 md:h-4 xl:w-5 xl:h-5"
                      aria-hidden="true"
                    />
                  ) : (
                    <Plus
                      className="w-3.5 h-3.5 md:w-4 md:h-4 xl:w-5 xl:h-5"
                      aria-hidden="true"
                    />
                  )}
                </button>

                {/* Bottom Icons */}
                <div
                  className={`flex items-center overflow-hidden transition-all duration-500 ease-in-out ${showBottomIcons ? "max-w-4xl opacity-100" : "max-w-0 opacity-0"}`}
                >
                  <div className="flex gap-1.5 md:gap-3 xl:gap-5 min-w-max px-0.5 md:px-1">
                    {[
                      { icon: Grid, label: "Media" },
                      { icon: Headphones, label: "Studio" },
                      { icon: Trophy, label: "Gamification" },
                      { icon: ShoppingBag, label: "Market" },
                      { icon: PersonStanding, label: "Leisure" },
                      { icon: Heart, label: "Lifestyle" },
                    ].map((item, i) => (
                      <button
                        key={i}
                        disabled
                        aria-label={`${item.label} (coming soon)`}
                        className="flex flex-col items-center gap-0.5 shrink-0 opacity-40 cursor-not-allowed"
                      >
                        <div className="w-6 h-6 md:w-7 md:h-7 xl:w-8 xl:h-8 rounded-full flex items-center justify-center text-gray-400">
                          <item.icon
                            className="w-3 h-3 md:w-3.5 md:h-3.5 xl:w-4 xl:h-4"
                            aria-hidden="true"
                          />
                        </div>
                        <span className="text-[9px] md:text-[10px] xl:text-[11px] font-medium text-gray-400">
                          {item.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Button */}
              <button
                className="btn-magnetic text-white px-2.5 py-1 md:px-4 md:py-1.5 xl:px-6 xl:py-2 rounded-md md:rounded-lg xl:rounded-xl font-semibold text-[10px] md:text-xs xl:text-sm shadow-md glow-primary whitespace-nowrap shrink-0 uppercase tracking-widest cursor-pointer"
                style={{ backgroundColor: "var(--app-primary, #4F46E5)" }}
              >
                {t(
                  `nav.${Object.entries(pageToPathMap).find(([label]) => label === activePage)?.[1] || "dashboard"}`,
                )}
              </button>
            </div>
          </div>
        </div>
        {/* end left column */}

        {/* Navigation Sidebar */}
        <div className="relative flex shrink-0 z-50">
          {/* Toggle Button */}
          <button
            onClick={() => setDesktopSidebarOpen(!desktopSidebarOpen)}
            aria-label={
              desktopSidebarOpen ? "Collapse sidebar" : "Expand sidebar"
            }
            aria-expanded={desktopSidebarOpen}
            className="flex absolute top-1/2 -translate-y-1/2 -inset-s-2.5 sm:-inset-s-3 xl:-inset-s-4 w-5 h-5 sm:w-6 sm:h-6 xl:w-8 xl:h-8 bg-white rounded-full shadow-md items-center justify-center text-gray-500 hover:text-gray-800 transition-all duration-300 ease-in-out z-60 cursor-pointer"
          >
            {desktopSidebarOpen ? (
              i18n.language === "ar" ? (
                <ChevronLeft
                  className="w-4 h-4 xl:w-5 xl:h-5"
                  aria-hidden="true"
                />
              ) : (
                <ChevronRight
                  className="w-4 h-4 xl:w-5 xl:h-5"
                  aria-hidden="true"
                />
              )
            ) : i18n.language === "ar" ? (
              <ChevronRight
                className="w-4 h-4 xl:w-5 xl:h-5"
                aria-hidden="true"
              />
            ) : (
              <ChevronLeft
                className="w-4 h-4 xl:w-5 xl:h-5"
                aria-hidden="true"
              />
            )}
          </button>

          {/* Collapsible content */}
          <div
            className={`flex transition-all duration-300 ease-in-out overflow-hidden ${desktopSidebarOpen ? "" : "w-0"}`}
          >
            {/* Purple left extension */}
            <div className="flex flex-col pt-13 md:pt-18 xl:pt-24">
              <div
                className="rounded-s-xl md:rounded-s-2xl w-3 md:w-4 xl:w-5 flex-1 shadow-sm -me-px"
                style={{
                  backgroundColor: "var(--app-sidebar-accent, #162d4a)",
                }}
              ></div>
            </div>
            {/* White sidebar */}
            <div
              className="flex flex-col items-center py-1 md:py-1.5 lg:py-2 glass-panel w-14 sm:w-16 md:w-18 lg:w-20 xl:w-24 rounded-ss-2xl md:rounded-ss-3xl xl:rounded-ss-[2.5rem] overflow-hidden flex-1 z-20"
              style={{
                color: "var(--app-sidebar-text, #6B7280)",
              }}
            >
              {/* Nav Items */}
              <nav
                aria-label="Main navigation"
                className="flex flex-col w-full px-1 sm:px-1.5 md:px-2 xl:px-3 overflow-y-auto min-h-0"
              >
                {[
                  {
                    icon: LayoutDashboard,
                    label: "Dashboard",
                    color: "text-sky-400",
                  },
                  {
                    icon: CheckCircle2,
                    label: "Platform Core",
                    color: "text-purple-400",
                  },
                  { icon: Wallet, label: "Finance", color: "text-yellow-400" },
                  { icon: Users, label: "HR & Staff", color: "text-pink-400" },
                  {
                    icon: UserPlus,
                    label: "Admissions",
                    color: "text-green-400",
                  },
                  {
                    icon: MessageSquare,
                    label: "Concierge AI",
                    color: "text-fuchsia-400",
                  },
                  {
                    icon: GraduationCap,
                    label: "Student Portal",
                    color: "text-gray-400",
                  },
                  {
                    icon: MonitorPlay,
                    label: "Teacher Cockpit",
                    color: "text-yellow-300",
                  },
                  {
                    icon: FileBadge,
                    label: "Credentials",
                    color: "text-blue-300",
                  },
                  {
                    icon: Building,
                    label: "School Life",
                    color: "text-lime-400",
                  },
                  { icon: Settings, label: "Settings", color: "text-gray-300" },
                  {
                    icon: Activity,
                    label: "Activity Logs",
                    color: "text-orange-400",
                  },
                  {
                    icon: Calendar,
                    label: "Academic Years",
                    color: "text-teal-400",
                  },
                  { icon: Home, label: "Hostel", color: "text-rose-400" },
                  {
                    icon: BarChart2,
                    label: "Analytics",
                    color: "text-emerald-400",
                  },
                ].map((item, i, arr) => {
                  const isActive = activePage === item.label;
                  const isConcierge = item.label === "Concierge AI";

                  return (
                    <div
                      key={i}
                      className="flex flex-col items-center flex-1 min-h-0"
                    >
                      <button
                        onClick={() => handlePageChange(item.label)}
                        aria-current={isActive ? "page" : undefined}
                        className={`btn-magnetic flex flex-col items-center justify-center gap-0 md:gap-0.5 flex-1 w-full px-0.5 md:px-0 rounded-md md:rounded-lg xl:rounded-xl cursor-pointer py-1 ${
                          isActive && !isConcierge
                            ? "text-white glow-primary"
                            : isActive && isConcierge
                              ? "bg-linear-to-r from-indigo-500 via-purple-500 to-pink-500 text-white animate-neon"
                              : !isActive && isConcierge
                                ? "text-fuchsia-500 animate-neon border border-fuchsia-200/50 bg-fuchsia-100/10 hover:bg-fuchsia-100/30 shadow-[0_0_15px_rgba(236,72,153,0.3)] my-1"
                                : "hover:bg-slate-300/20"
                        }`}
                        style={
                          isActive && !isConcierge
                            ? { backgroundColor: "var(--app-primary, #4F46E5)" }
                            : undefined
                        }
                      >
                        <div
                          className={`${isActive ? "text-white" : item.color || ""} ${isConcierge && !isActive ? "relative" : ""}`}
                        >
                          {isConcierge && !isActive && (
                            <div className="absolute inset-0 bg-white/20 blur-md rounded-full"></div>
                          )}
                          <item.icon
                            className={`w-4 h-4 md:w-5 md:h-5 xl:w-6 xl:h-6 ${!!isConcierge ? "relative z-10 animate-float" : "drop-shadow-sm"}`}
                            aria-hidden="true"
                          />
                        </div>
                        <span
                          className={`text-[8px] sm:text-[9px] md:text-[10px] xl:text-[11px] font-extrabold text-center leading-tight px-0.5 uppercase tracking-wide ${isConcierge ? "tracking-wider" : ""}`}
                        >
                          {t(`nav.${pageToPathMap[item.label]}`)}
                        </span>
                      </button>
                      {i < arr.length - 1 && (
                        <svg
                          width="100%"
                          height="6"
                          viewBox="0 0 100 12"
                          preserveAspectRatio="none"
                          className="w-full shrink-0"
                          aria-hidden="true"
                        >
                          <defs>
                            {/* Animated shimmer gradient */}
                            <linearGradient
                              id={`sh${i}`}
                              x1="0%"
                              y1="0%"
                              x2="100%"
                              y2="0%"
                            >
                              <stop offset="0%" stopColor="transparent">
                                <animate
                                  attributeName="stopColor"
                                  values="transparent;#818CF8;transparent"
                                  dur={`${2 + (i % 3) * 0.4}s`}
                                  repeatCount="indefinite"
                                />
                              </stop>
                              <stop
                                offset="20%"
                                stopColor="#C7D2FE"
                                stopOpacity="0.15"
                              />
                              <stop
                                offset="40%"
                                stopColor="#A5B4FC"
                                stopOpacity="0.6"
                              />
                              <stop offset="50%" stopColor="#818CF8">
                                <animate
                                  attributeName="stopOpacity"
                                  values="0.8;1;0.8"
                                  dur="1.5s"
                                  repeatCount="indefinite"
                                />
                              </stop>
                              <stop
                                offset="60%"
                                stopColor="#A5B4FC"
                                stopOpacity="0.6"
                              />
                              <stop
                                offset="80%"
                                stopColor="#C7D2FE"
                                stopOpacity="0.15"
                              />
                              <stop offset="100%" stopColor="transparent">
                                <animate
                                  attributeName="stopColor"
                                  values="transparent;#818CF8;transparent"
                                  dur={`${2 + (i % 3) * 0.4}s`}
                                  repeatCount="indefinite"
                                />
                              </stop>
                            </linearGradient>
                            {/* Deep shadow gradient */}
                            <linearGradient
                              id={`sdw${i}`}
                              x1="0%"
                              y1="0%"
                              x2="100%"
                              y2="0%"
                            >
                              <stop offset="0%" stopColor="transparent" />
                              <stop
                                offset="20%"
                                stopColor="#312E81"
                                stopOpacity="0.08"
                              />
                              <stop
                                offset="50%"
                                stopColor="#312E81"
                                stopOpacity="0.25"
                              />
                              <stop
                                offset="80%"
                                stopColor="#312E81"
                                stopOpacity="0.08"
                              />
                              <stop offset="100%" stopColor="transparent" />
                            </linearGradient>
                            {/* Top specular highlight */}
                            <linearGradient
                              id={`sp${i}`}
                              x1="0%"
                              y1="0%"
                              x2="100%"
                              y2="0%"
                            >
                              <stop offset="0%" stopColor="transparent" />
                              <stop
                                offset="30%"
                                stopColor="white"
                                stopOpacity="0"
                              />
                              <stop
                                offset="48%"
                                stopColor="white"
                                stopOpacity="0.95"
                              >
                                <animate
                                  attributeName="stopOpacity"
                                  values="0.7;1;0.7"
                                  dur="2s"
                                  repeatCount="indefinite"
                                />
                              </stop>
                              <stop
                                offset="52%"
                                stopColor="white"
                                stopOpacity="0.95"
                              >
                                <animate
                                  attributeName="stopOpacity"
                                  values="0.7;1;0.7"
                                  dur="2s"
                                  repeatCount="indefinite"
                                />
                              </stop>
                              <stop
                                offset="70%"
                                stopColor="white"
                                stopOpacity="0"
                              />
                              <stop offset="100%" stopColor="transparent" />
                            </linearGradient>
                            {/* Glow filter for center gem */}
                            <filter
                              id={`gw${i}`}
                              x="-50%"
                              y="-50%"
                              width="200%"
                              height="200%"
                            >
                              <feGaussianBlur
                                in="SourceGraphic"
                                stdDeviation="1.5"
                                result="blur"
                              />
                              <feColorMatrix
                                in="blur"
                                type="matrix"
                                values="0 0 0 0 0.4 0 0 0 0 0.35 0 0 0 0 0.95 0 0 0 1 0"
                                result="glow"
                              />
                              <feMerge>
                                <feMergeNode in="glow" />
                                <feMergeNode in="SourceGraphic" />
                              </feMerge>
                            </filter>
                            {/* Soft blur for shadow */}
                            <filter id={`sb${i}`}>
                              <feGaussianBlur
                                in="SourceGraphic"
                                stdDeviation="0.6"
                              />
                            </filter>
                            {/* Radial glow for gem */}
                            <radialGradient
                              id={`rg${i}`}
                              cx="50%"
                              cy="50%"
                              r="50%"
                            >
                              <stop
                                offset="0%"
                                stopColor="#A78BFA"
                                stopOpacity="0.9"
                              >
                                <animate
                                  attributeName="stopOpacity"
                                  values="0.6;1;0.6"
                                  dur={`${1.5 + (i % 2) * 0.5}s`}
                                  repeatCount="indefinite"
                                />
                              </stop>
                              <stop
                                offset="40%"
                                stopColor="#7C3AED"
                                stopOpacity="0.5"
                              />
                              <stop
                                offset="100%"
                                stopColor="#4F46E5"
                                stopOpacity="0"
                              />
                            </radialGradient>
                          </defs>
                          {/* Layer 1: Deep inset shadow */}
                          <path
                            d="M0,7.5 C8,5 16,8 25,5.5 C33,3 42,7 50,4.5 C58,2 67,6.5 75,4 C83,1.5 92,5 100,3.5"
                            fill="none"
                            stroke={`url(#sdw${i})`}
                            strokeWidth="3"
                            filter={`url(#sb${i})`}
                          />
                          {/* Layer 2: Main iridescent stroke */}
                          <path
                            d="M0,6 C8,3.5 16,7 25,4.5 C33,2 42,6 50,3.5 C58,1 67,5.5 75,3 C83,0.5 92,4 100,2"
                            fill="none"
                            stroke={`url(#sh${i})`}
                            strokeWidth="1.4"
                            strokeLinecap="round"
                          >
                            <animate
                              attributeName="strokeWidth"
                              values="1.2;1.6;1.2"
                              dur="3s"
                              repeatCount="indefinite"
                            />
                          </path>
                          {/* Layer 3: Crisp specular highlight */}
                          <path
                            d="M0,5.5 C8,3 16,6.5 25,4 C33,1.5 42,5.5 50,3 C58,0.5 67,5 75,2.5 C83,0 92,3.5 100,1.5"
                            fill="none"
                            stroke={`url(#sp${i})`}
                            strokeWidth="0.5"
                            strokeLinecap="round"
                          />
                          {/* Animated pulsing glow behind center gem */}
                          <circle cx="50" cy="4" r="3" fill={`url(#rg${i})`}>
                            <animate
                              attributeName="r"
                              values="2;3.5;2"
                              dur={`${2 + (i % 3) * 0.3}s`}
                              repeatCount="indefinite"
                            />
                          </circle>
                          {/* Center gem — faceted diamond */}
                          <g filter={`url(#gw${i})`}>
                            <polygon
                              points="50,1.5 52,4 50,6.5 48,4"
                              fill="#7C3AED"
                              opacity="0.7"
                            >
                              <animate
                                attributeName="opacity"
                                values="0.5;0.8;0.5"
                                dur="2s"
                                repeatCount="indefinite"
                              />
                            </polygon>
                            <polygon
                              points="50,1.5 52,4 50,3.5 48,4"
                              fill="#A78BFA"
                              opacity="0.9"
                            />
                            <polygon
                              points="50,2.2 50.8,4 50,5.8 49.2,4"
                              fill="white"
                              opacity="0.7"
                            >
                              <animate
                                attributeName="opacity"
                                values="0.4;0.9;0.4"
                                dur="1.8s"
                                repeatCount="indefinite"
                              />
                            </polygon>
                          </g>
                        </svg>
                      )}
                    </div>
                  );
                })}
              </nav>
            </div>
          </div>
        </div>
      </div>
      {/* end content + sidebar row */}

      <NotificationDrawer
        isOpen={isNotificationDrawerOpen}
        onClose={() => setIsNotificationDrawerOpen(false)}
      />
    </div>
  );
}
