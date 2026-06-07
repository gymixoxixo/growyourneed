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
  Heart,
  Home,
  Inbox,
  LayoutDashboard,
  List,
  Loader2,
  LogOut,
  MessageSquare,
  MonitorPlay,
  Package,
  Palette,
  PieChart,
  Puzzle,
  Receipt,
  Search,
  Settings,
  Shield,
  ShieldCheck,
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
  type LucideIcon,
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
import NotificationCenterPanel from "./components/NotificationCenterPanel";
import NotificationUnavailablePanel from "./components/NotificationUnavailablePanel";
import {
  ActionToolbar,
  FooterAppWindowFrame,
  matchesFooterAppPath,
  RightSidebarRail,
  SubnavTabs,
  useFooterAppManager,
  type RightRailItem,
} from "./components/workspace-shell";
import FooterAppsPanel from "./footer-apps/FooterAppsPanel";
import {
  FooterAppRouteFallback,
  createFooterAppPlatform,
  resolveActiveFooterAppConfig,
  resolveActiveFooterAppTab,
  type FooterAppShellRole,
} from "./footer-apps/platform";
import { useAdminSearch } from "./hooks/admin-school/useAdminSearch";
import { useModuleConfig } from "./hooks/admin-school/useModuleConfig";
import {
  useNotifications,
  useRealtimeNotifications,
} from "./hooks/admin-school/useNotifications";
import { useUpdateAnyFooterAppPreference } from "./hooks/footer-apps/useFooterApps";
import apiClient from "./lib/api-client";
import {
  adminPageToPathMap,
  createAdminModuleState,
  getFirstVisibleAdminRoute,
  getVisibleAdminSubpageKeys,
  isAdminPageLabel,
  isAdminPageVisible,
  isAdminPathEnabled,
  isAdminSubpageVisible,
  resolveAdminPageFromPath,
  type AdminHeaderKeyMap,
  type AdminPageLabel,
} from "./lib/admin-module-navigation";
import { usePageAnalytics } from "./lib/analytics";
import { logoutAuthSession, useAuthSession } from "./lib/auth-session";
import {
  getDefaultRouteForUser,
  type StoredAuthUser,
} from "./lib/auth-routing";
import { addRouteBreadcrumb, setMonitoringUser } from "./lib/monitoring";
import { applyAppearanceVars } from "./pages/admin-school/SettingsPage/Appearance";
import type { FooterAppId } from "./types/footer-apps";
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
const SaasAdmin = lazy(() => import("./pages/admin-school/SaasAdmin"));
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
    <div className="flex h-full w-full items-center justify-center">
      <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
    </div>
  );
}

type AdminHeaderButton = {
  icon: React.ElementType;
  label: string;
  key: string;
};

const headerButtonsConfig: Record<AdminPageLabel, AdminHeaderButton[]> = {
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
    { icon: Puzzle, label: "Plugins", key: "plugins" },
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

export const adminHeaderButtonsConfig = headerButtonsConfig;

const adminHeaderKeysByPage = Object.entries(headerButtonsConfig).reduce<
  AdminHeaderKeyMap
>((acc, [pageLabel, buttons]) => {
  if (isAdminPageLabel(pageLabel)) {
    acc[pageLabel] = buttons.map((button) => button.key);
  }

  return acc;
}, {});

const adminRightRailConfig: Array<{
  pageLabel: AdminPageLabel;
  railLabel: string;
  icon: LucideIcon;
  color: string;
  accent?: boolean;
  superAdminOnly?: boolean;
}> = [
  { pageLabel: "Dashboard", railLabel: "Dashboard", icon: LayoutDashboard, color: "text-sky-400" },
  { pageLabel: "Platform Core", railLabel: "Core", icon: CheckCircle2, color: "text-purple-400" },
  { pageLabel: "Finance", railLabel: "Finance", icon: Wallet, color: "text-yellow-400" },
  { pageLabel: "HR & Staff", railLabel: "Staff", icon: Users, color: "text-pink-400" },
  { pageLabel: "Admissions", railLabel: "Admissions", icon: UserPlus, color: "text-green-400" },
  { pageLabel: "Concierge AI", railLabel: "AI", icon: MessageSquare, color: "text-fuchsia-400", accent: true },
  { pageLabel: "Student Portal", railLabel: "Students", icon: GraduationCap, color: "text-gray-400" },
  { pageLabel: "Teacher Cockpit", railLabel: "Teachers", icon: MonitorPlay, color: "text-yellow-300" },
  { pageLabel: "Credentials", railLabel: "Records", icon: FileBadge, color: "text-blue-300" },
  { pageLabel: "School Life", railLabel: "Life", icon: Building, color: "text-lime-400" },
  { pageLabel: "Settings", railLabel: "Settings", icon: Settings, color: "text-gray-300" },
  { pageLabel: "Activity Logs", railLabel: "Logs", icon: Activity, color: "text-orange-400" },
  { pageLabel: "Academic Years", railLabel: "Years", icon: Calendar, color: "text-teal-400" },
  { pageLabel: "Hostel", railLabel: "Hostel", icon: Home, color: "text-rose-400" },
  { pageLabel: "Analytics", railLabel: "Analytics", icon: BarChart2, color: "text-emerald-400" },
  { pageLabel: "SaaS Admin", railLabel: "SaaS", icon: Building2, color: "text-cyan-400", superAdminOnly: true },
];

function PublicAppRoutes() {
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

function ProviderOwnerAccessDenied() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-slate-100">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/5 p-6 text-center shadow-2xl backdrop-blur">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-bold">
          {t("provider.accessDenied.title", {
            defaultValue: "Owner access required",
          })}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-300">
          {t("provider.accessDenied.description", {
            defaultValue:
              "This provider console is reserved for super-admin owner accounts.",
          })}
        </p>
        <button
          type="button"
          onClick={() => {
            void logoutAuthSession().finally(() =>
              navigate("/login", { replace: true }),
            );
          }}
          className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-slate-200"
        >
          <LogOut className="h-4 w-4" />
          {t("provider.accessDenied.signOut", { defaultValue: "Sign out" })}
        </button>
      </div>
    </div>
  );
}

interface AuthenticatedRoleRouterProps {
  token: string | null;
  user: StoredAuthUser;
}

function AuthenticatedRoleRouter({
  token,
  user,
}: AuthenticatedRoleRouterProps) {
  const location = useLocation();
  const pathname = location.pathname;
  const segment = pathname.split("/").filter(Boolean)[0] ?? "";
  const defaultRoute = getDefaultRouteForUser(user);
  const isPublicPath =
    pathname === "/login" ||
    pathname === "/auth/callback" ||
    pathname === "/reset-password";
  const isProviderOwner =
    user.role === "provider" && Boolean(user.is_super_admin);
  const needsScopedRoute =
    user.role === "teacher" ||
    user.role === "student" ||
    user.role === "parent" ||
    user.role === "provider" ||
    user.role === "individual";

  if (user.role === "provider" && !isProviderOwner) {
    return <ProviderOwnerAccessDenied />;
  }

  if (segment === "t") {
    if (user.role !== "teacher" && user.role !== "admin") {
      return <Navigate to={defaultRoute} replace />;
    }
    return (
      <Suspense fallback={<PageLoader />}>
        <TeacherApp />
      </Suspense>
    );
  }

  if (segment === "s") {
    if (user.role !== "student") {
      return <Navigate to={defaultRoute} replace />;
    }
    return (
      <Suspense fallback={<PageLoader />}>
        <StudentApp />
      </Suspense>
    );
  }

  if (segment === "p") {
    if (user.role !== "parent") {
      return <Navigate to={defaultRoute} replace />;
    }
    return (
      <Suspense fallback={<PageLoader />}>
        <ParentApp />
      </Suspense>
    );
  }

  if (segment === "pv") {
    if (!isProviderOwner) {
      return <Navigate to={defaultRoute} replace />;
    }
    return (
      <Suspense fallback={<PageLoader />}>
        <ProviderApp />
      </Suspense>
    );
  }

  if (segment === "i") {
    if (user.role !== "individual") {
      return <Navigate to={defaultRoute} replace />;
    }
    return (
      <Suspense fallback={<PageLoader />}>
        <IndividualApp />
      </Suspense>
    );
  }

  if (segment === "saas") {
    if (!isProviderOwner) {
      return <Navigate to={defaultRoute} replace />;
    }
    return <AdminShellApp token={token} user={user} />;
  }

  if (isPublicPath || pathname === "/" || needsScopedRoute) {
    return <Navigate to={defaultRoute} replace />;
  }

  return <AdminShellApp token={token} user={user} />;
}

function AdminShellApp({ token, user }: AuthenticatedRoleRouterProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  // Load and apply appearance settings
  useEffect(() => {
    if (!token) return;
    apiClient
      .get("/settings/appearance")
      .then((res) => {
        if (res.data?.data) applyAppearanceVars(res.data.data);
      })
      .catch(() => {
        /* Appearance loading is non-critical */
      });
  }, [token]);

  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const activePage = useMemo(
    () => resolveAdminPageFromPath(location.pathname),
    [location.pathname],
  );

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
  const [isNotificationDrawerOpen, setIsNotificationDrawerOpen] =
    useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const profileDropdownRef = useRef<HTMLDivElement>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const footerAppRole: FooterAppShellRole =
    user.role === "provider" ? "provider" : "admin";
  const updateFooterAppPreference = useUpdateAnyFooterAppPreference(footerAppRole);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const adminSearch = useAdminSearch(debouncedSearchQuery);
  const moduleConfigQuery = useModuleConfig();
  const searchResults = adminSearch.data ?? [];
  const canUseSchoolNotifications =
    user.role !== "provider" && Boolean(user.school_id);
  const { data: shellNotifications = [] } = useNotifications(
    canUseSchoolNotifications,
  );
  useRealtimeNotifications(canUseSchoolNotifications);
  const showSearchLoading =
    adminSearch.isFetching && debouncedSearchQuery.length >= 2;
  const showSearchError = adminSearch.isError && debouncedSearchQuery.length >= 2;
  const moduleState = useMemo(
    () =>
      createAdminModuleState(
        moduleConfigQuery.data,
        moduleConfigQuery.isSuccess,
      ),
    [moduleConfigQuery.data, moduleConfigQuery.isSuccess],
  );
  const { appConfigs, footerApps } = useMemo(
    () => createFooterAppPlatform(footerAppRole),
    [footerAppRole],
  );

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

    const normalizedValue = value.trim();

    if (normalizedValue.length < 2) {
      setDebouncedSearchQuery("");
      setSearchOpen(false);
      return;
    }

    searchTimerRef.current = setTimeout(() => {
      setDebouncedSearchQuery(normalizedValue);
      setSearchOpen(true);
    }, 300);
  };

  const handleSearchResultSelect = (result: SearchResultItem) => {
    if (!result.path) {
      return;
    }

    setSearchOpen(false);
    setSearchQuery("");
    setDebouncedSearchQuery("");
    navigate(result.path);
  };

  const userName = user.name || user.email || "User";
  const userInitials = userName
    .split(" ")
    .map((word: string) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  // Teacher portal — completely separate layout
  // Student portal — completely separate layout
  // Parent portal — completely separate layout
  const handlePageChange = (pageLabel: AdminPageLabel) => {
    if (!isAdminPageVisible(pageLabel, adminHeaderKeysByPage, moduleState)) {
      navigate(
        getFirstVisibleAdminRoute(
          adminHeaderKeysByPage,
          moduleState,
          "Dashboard",
        ),
      );
      return;
    }

    const pagePath = adminPageToPathMap[pageLabel];
    const firstKey = getVisibleAdminSubpageKeys(
      pageLabel,
      adminHeaderKeysByPage[pageLabel],
      moduleState,
    )[0];
    navigate(`/${pagePath}${firstKey ? `/${firstKey}` : ""}`);
  };

  const handleSubPageChange = (key: string) => {
    if (!isAdminSubpageVisible(activePage, key, moduleState)) {
      return;
    }

    navigate(`/${adminPageToPathMap[activePage]}/${key}`);
  };

  const footerDock = useFooterAppManager({
    items: footerApps,
    pathname: location.pathname,
    navigate,
    defaultBasePath: "/dashboard/overview",
  });

  // Provider portal — super admins only
  const activeFooterAppConfig = resolveActiveFooterAppConfig(
    location.pathname,
    footerDock.activeItemId,
    appConfigs,
  );
  const activeFooterAppId = activeFooterAppConfig?.id ?? null;
  const activeFooterAppTab = resolveActiveFooterAppTab(
    location.pathname,
    activeFooterAppId,
    appConfigs,
  );

  const isModuleBlockedPath =
    moduleConfigQuery.isSuccess &&
    !activeFooterAppConfig &&
    !isAdminPathEnabled(location.pathname, adminHeaderKeysByPage, moduleState);

  useEffect(() => {
    if (!isModuleBlockedPath) {
      return;
    }

    navigate(
      getFirstVisibleAdminRoute(adminHeaderKeysByPage, moduleState, activePage),
      { replace: true },
    );
  }, [activePage, isModuleBlockedPath, moduleState, navigate]);

  const railActivePage = useMemo(
    () =>
      resolveAdminPageFromPath(
        activeFooterAppConfig ? footerDock.basePath : location.pathname,
      ),
    [activeFooterAppConfig, footerDock.basePath, location.pathname],
  );

  const handleFooterAppTabChange = (appId: FooterAppId, tabId: string) => {
    const app = appConfigs[appId];
    const tab = app.tabs.find((item) => item.id === tabId) ?? app.tabs[0];
    if (!tab) {
      return;
    }

    navigate(tab.route);
    updateFooterAppPreference.mutate({
      appId,
      payload: {
        last_tab_id: tab.id,
      },
    });
  };

  const activeHeaderButtons = useMemo(
    () =>
      (headerButtonsConfig[activePage] || []).filter((button) =>
        isAdminSubpageVisible(activePage, button.key, moduleState),
      ),
    [activePage, moduleState],
  );

  const headerSubnavItems = activeFooterAppConfig
    ? activeFooterAppConfig.tabs.map((tab) => ({
        key: tab.id,
        label: tab.label,
        icon: tab.icon,
      }))
    : activeHeaderButtons.map((btn) => ({
        key: btn.key,
        label: btn.label,
        icon: btn.icon,
      }));

  const headerLeft = activeFooterAppConfig && activeFooterAppId ? (
    <div className="flex min-w-0 items-center gap-3">
      <button
        type="button"
        onClick={() =>
          navigate(
            activeFooterAppTab?.route ||
              activeFooterAppConfig.tabs[0]?.route ||
              "/dashboard/overview",
          )
        }
        className="btn-magnetic flex shrink-0 items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-xs font-black uppercase tracking-[0.16em] text-white shadow-sm md:rounded-2xl md:px-4 md:text-sm"
      >
        <activeFooterAppConfig.icon className="h-7 w-7 shrink-0" />
        <span>{activeFooterAppConfig.title}</span>
      </button>
      <SubnavTabs
        items={headerSubnavItems}
        activeKey={
          activeFooterAppTab?.id || activeFooterAppConfig.tabs[0]?.id || ""
        }
        onSelect={(key) => handleFooterAppTabChange(activeFooterAppId, key)}
      />
    </div>
  ) : (
    <SubnavTabs
      items={headerSubnavItems}
      activeKey={
        activeHeaderButtons.find((item) => item.label === activeSubPage)?.key ||
        activeHeaderButtons[0]?.key ||
        ""
      }
      onSelect={handleSubPageChange}
    />
  );

  const rightRailItems: RightRailItem[] = adminRightRailConfig
    .filter((item) => {
      if (!isAdminPageVisible(item.pageLabel, adminHeaderKeysByPage, moduleState)) {
        return false;
      }

      if (user.role === "provider") return item.pageLabel === "SaaS Admin";
      return !item.superAdminOnly || Boolean(user.is_super_admin);
    })
    .map((item) => ({
      icon: item.icon,
      label: item.railLabel,
      color: item.color,
      accent: item.accent,
      active: railActivePage === item.pageLabel,
      onClick: () => handlePageChange(item.pageLabel),
    }));
  const unreadNotificationCount = canUseSchoolNotifications
    ? shellNotifications.filter((notification) => !notification.read).length
    : 0;
  const notificationButtonLabel =
    unreadNotificationCount > 0
      ? t("notifications.openWithUnread", {
          defaultValue: `Open notifications (${unreadNotificationCount} unread)`,
          count: unreadNotificationCount,
        })
      : t("notifications.open", {
          defaultValue: "Open notifications",
        });
  const unavailableNotificationsTitle = t("notifications.unavailable", {
    defaultValue: "Notifications are unavailable",
  });
  const unavailableNotificationsDescription = t(
    "notifications.schoolScopeRequired",
    {
      defaultValue:
        "Notifications require a school-scoped account. Provider owner alerts are not backed by the notifications API yet.",
    },
  );

  const routeContent = isModuleBlockedPath ? (
    <PageLoader />
  ) : (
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
        <Route path="/saas/*" element={<SaasAdmin />} />
        <Route path="/analytics/*" element={<AnalyticsDashboard />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route
          path="/admin/apps/:appId"
          element={
            <FooterAppRouteFallback
              appConfigs={appConfigs}
              defaultRoute="/dashboard/overview"
            />
          }
        />
        <Route
          path="/admin/apps/:appId/:tabId"
          element={<div className="flex h-full w-full" />}
        />
        <Route
          path="*"
          element={<div className="p-8">Page Not Found</div>}
        />
      </Routes>
    </Suspense>
  );

  const activeWindowItem =
    footerDock.activeItem &&
    (footerDock.activeItem.render ||
      (footerDock.activeItem.route &&
        matchesFooterAppPath(location.pathname, footerDock.activeItem)))
      ? footerDock.activeItem
      : footerApps.find((item) => matchesFooterAppPath(location.pathname, item)) ||
        null;

  const shellContent = activeWindowItem ? (
    <FooterAppWindowFrame
      item={activeWindowItem}
      isMaximized={footerDock.maximized}
      onMinimize={footerDock.minimizeActiveApp}
      onToggleMaximize={footerDock.toggleMaximized}
      onClose={() => footerDock.closeApp(activeWindowItem.id)}
      onSettings={() => {
        if (activeFooterAppConfig) {
          navigate(activeFooterAppConfig.settingsRoute);
        }
      }}
    >
      {activeFooterAppId ? (
        <FooterAppsPanel
          appConfigs={appConfigs}
          appId={activeFooterAppId}
          activeTabId={activeFooterAppTab?.id || activeFooterAppConfig?.tabs[0]?.id}
        />
      ) : activeWindowItem.render ? (
        activeWindowItem.render()
      ) : (
        routeContent
      )}
    </FooterAppWindowFrame>
  ) : (
    routeContent
  );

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
          {headerLeft}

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
              {searchOpen && (
                <div className="absolute inset-s-0 top-full mt-1 w-72 bg-white rounded-xl shadow-lg border border-gray-100 py-1 z-50 max-h-80 overflow-y-auto">
                  {showSearchLoading ? (
                    <div className="flex items-center gap-3 px-4 py-4 text-sm text-gray-500">
                      <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                      {t("common.loading", "Loading...")}
                    </div>
                  ) : showSearchError ? (
                    <div className="space-y-3 px-4 py-4 text-sm text-gray-500">
                      <p>{t("common.error_loading", "Failed to load data")}</p>
                      <button
                        type="button"
                        onClick={() => void adminSearch.refetch()}
                        className="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                      >
                        {t("common.retry", "Retry")}
                      </button>
                    </div>
                  ) : searchResults.length > 0 ? (
                    searchResults.map((r) => {
                      const resultPath = r.path;

                      return (
                        <button
                          key={`${r.type}-${r.id}`}
                          type="button"
                          disabled={!resultPath}
                          className={`w-full text-start px-4 py-2.5 flex items-center gap-3 ${
                            resultPath
                              ? "cursor-pointer hover:bg-gray-50"
                              : "cursor-not-allowed opacity-60"
                          }`}
                          onClick={() => handleSearchResultSelect(r)}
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
                      );
                    })
                  ) : (
                    <div className="px-4 py-4 text-center text-sm text-gray-500">
                      {t("common.no_results")}
                    </div>
                  )}
                </div>
              )}
            </div>
            {/* Bell */}
            <button
              onClick={() => setIsNotificationDrawerOpen(true)}
              aria-label={notificationButtonLabel}
              className="relative text-gray-500 hover:text-gray-700 cursor-pointer"
            >
              <Bell className="w-4 h-4 xl:w-5 xl:h-5" aria-hidden="true" />
              {unreadNotificationCount > 0 ? (
                <span className="absolute -top-0.5 -inset-e-0.5 w-1.5 h-1.5 xl:w-2 xl:h-2 bg-red-500 rounded-full border-2 border-[#F4F5F7]">
                  <span className="sr-only">{notificationButtonLabel}</span>
                </span>
              ) : null}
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
                      {user.email || ""}
                    </p>
                    {user.role && (
                      <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-medium rounded-full bg-indigo-50 text-indigo-600 capitalize">
                        {user.role}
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
                      void logoutAuthSession().finally(() => navigate("/login"));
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
            {shellContent}
          </main>

          <ActionToolbar
            expanded={footerDock.expanded}
            onToggle={footerDock.toggleExpanded}
            actions={footerApps}
            minimizedActions={footerDock.minimizedItems}
            activeActionId={footerDock.activeItemId}
            onActionSelect={footerDock.openApp}
            onActionClose={footerDock.closeApp}
            primaryLabel={activeFooterAppConfig?.title || activePage}
            onPrimaryAction={() =>
              activeFooterAppId
                ? navigate(
                    activeFooterAppTab?.route ||
                      activeFooterAppConfig?.tabs[0]?.route ||
                      "/dashboard/overview",
                  )
                : handlePageChange(activePage)
            }
          />
        </div>
        {/* end left column */}

        <RightSidebarRail
          isOpen={desktopSidebarOpen}
          language={i18n.language}
          items={rightRailItems}
          onToggle={() => setDesktopSidebarOpen((current) => !current)}
        />
      </div>
      {/* end content + sidebar row */}

      <NotificationDrawer
        isOpen={isNotificationDrawerOpen}
        onClose={() => setIsNotificationDrawerOpen(false)}
      >
        {canUseSchoolNotifications ? (
          <NotificationCenterPanel
            variant="drawer"
            onClose={() => setIsNotificationDrawerOpen(false)}
          />
        ) : (
          <NotificationUnavailablePanel
            title={unavailableNotificationsTitle}
            description={unavailableNotificationsDescription}
            onClose={() => setIsNotificationDrawerOpen(false)}
          />
        )}
      </NotificationDrawer>
    </div>
  );
}

export default function App() {
  const { i18n } = useTranslation();
  const location = useLocation();
  const { token, user, isAuthenticated } = useAuthSession();

  useEffect(() => {
    document.dir = i18n.language === "ar" ? "rtl" : "ltr";
  }, [i18n.language]);

  usePageAnalytics(isAuthenticated);

  useEffect(() => {
    addRouteBreadcrumb(location.pathname);
  }, [location.pathname]);

  useEffect(() => {
    setMonitoringUser(
      user.id
        ? {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
          }
        : null,
    );
  }, [user.email, user.id, user.name, user.role]);

  if (!isAuthenticated) {
    return <PublicAppRoutes />;
  }

  return <AuthenticatedRoleRouter token={token} user={user} />;
}
