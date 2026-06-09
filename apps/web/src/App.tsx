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
  type LucideIcon,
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
  TrendingUp,
  Trophy,
  User,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  Webhook,
} from "lucide-react";
import {
  lazy,
  type ReactElement,
  type ReactNode,
  type RefObject,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import NotificationCenterPanel from "./components/NotificationCenterPanel";
import NotificationDrawer from "./components/NotificationDrawer";
import NotificationUnavailablePanel from "./components/NotificationUnavailablePanel";
import {
  ActionToolbar,
  type FooterAppItem,
  FooterAppWindowFrame,
  matchesFooterAppPath,
  type RightRailItem,
  RightSidebarRail,
  SubnavTabs,
  useFooterAppManager,
} from "./components/workspace-shell";
import FooterAppsPanel from "./footer-apps/FooterAppsPanel";
import {
  createFooterAppPlatform,
  FooterAppRouteFallback,
  type FooterAppShellRole,
  resolveActiveFooterAppConfig,
  resolveActiveFooterAppTab,
} from "./footer-apps/platform";
import { useAdminSearch } from "./hooks/admin-school/useAdminSearch";
import { useModuleConfig } from "./hooks/admin-school/useModuleConfig";
import { useNotifications, useRealtimeNotifications } from "./hooks/admin-school/useNotifications";
import { useUpdateAnyFooterAppPreference } from "./hooks/footer-apps/useFooterApps";
import {
  type AdminHeaderKeyMap,
  type AdminPageLabel,
  adminPageToPathMap,
  createAdminModuleState,
  getFirstVisibleAdminRoute,
  getVisibleAdminSubpageKeys,
  isAdminPageLabel,
  isAdminPageVisible,
  isAdminPathEnabled,
  isAdminSubpageVisible,
  resolveAdminPageFromPath,
} from "./lib/admin-module-navigation";
import { usePageAnalytics } from "./lib/analytics";
import apiClient from "./lib/api-client";
import { getDefaultRouteForUser, type StoredAuthUser } from "./lib/auth-routing";
import { logoutAuthSession, useAuthSession } from "./lib/auth-session";
import { addRouteBreadcrumb, setMonitoringUser } from "./lib/monitoring";
import { applyAppearanceVars } from "./pages/admin-school/SettingsPage/Appearance";
import type { SearchResultItem } from "./types";
import type { FooterAppId } from "./types/footer-apps";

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
const OAuthCallbackPage = lazy(() => import("./pages/individual/OAuthCallback"));
const ResetPasswordPage = lazy(() => import("./pages/admin-school/ResetPassword"));
const ProfilePage = lazy(() => import("./pages/admin-school/Profile"));
const SchoolLife = lazy(() => import("./pages/admin-school/SchoolLife"));
const SaasAdmin = lazy(() => import("./pages/admin-school/SaasAdmin"));
const SettingsPage = lazy(() => import("./pages/admin-school/SettingsPage"));
const StudentPortal = lazy(() => import("./pages/admin-school/StudentPortal"));
const TeacherCockpit = lazy(() => import("./pages/admin-school/TeacherCockpit"));
const ParentApp = lazy(() => import("./pages/parent/ParentApp"));
const StudentApp = lazy(() => import("./pages/student/StudentApp"));
const TeacherApp = lazy(() => import("./pages/teacher/TeacherApp"));
const AnalyticsDashboard = lazy(() => import("./pages/admin-school/Analytics"));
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

const adminHeaderKeysByPage = Object.entries(headerButtonsConfig).reduce<AdminHeaderKeyMap>(
  (acc, [pageLabel, buttons]) => {
    if (isAdminPageLabel(pageLabel)) {
      acc[pageLabel] = buttons.map((button) => button.key);
    }

    return acc;
  },
  {},
);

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
  {
    pageLabel: "Concierge AI",
    railLabel: "AI",
    icon: MessageSquare,
    color: "text-fuchsia-400",
    accent: true,
  },
  {
    pageLabel: "Student Portal",
    railLabel: "Students",
    icon: GraduationCap,
    color: "text-gray-400",
  },
  {
    pageLabel: "Teacher Cockpit",
    railLabel: "Teachers",
    icon: MonitorPlay,
    color: "text-yellow-300",
  },
  { pageLabel: "Credentials", railLabel: "Records", icon: FileBadge, color: "text-blue-300" },
  { pageLabel: "School Life", railLabel: "Life", icon: Building, color: "text-lime-400" },
  { pageLabel: "Settings", railLabel: "Settings", icon: Settings, color: "text-gray-300" },
  { pageLabel: "Activity Logs", railLabel: "Logs", icon: Activity, color: "text-orange-400" },
  { pageLabel: "Academic Years", railLabel: "Years", icon: Calendar, color: "text-teal-400" },
  { pageLabel: "Hostel", railLabel: "Hostel", icon: Home, color: "text-rose-400" },
  { pageLabel: "Analytics", railLabel: "Analytics", icon: BarChart2, color: "text-emerald-400" },
  {
    pageLabel: "SaaS Admin",
    railLabel: "SaaS",
    icon: Building2,
    color: "text-cyan-400",
    superAdminOnly: true,
  },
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
  const handleSignOut = () => {
    logoutAuthSession()
      .catch(() => undefined)
      .finally(() => navigate("/login", { replace: true }));
  };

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
            defaultValue: "This provider console is reserved for super-admin owner accounts.",
          })}
        </p>
        <button
          type="button"
          onClick={handleSignOut}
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

interface ScopedAppRouteConfig {
  canAccess: (user: StoredAuthUser, isProviderOwner: boolean) => boolean;
  render: () => ReactElement;
  segment: string;
}

const publicAuthPaths = new Set(["/login", "/auth/callback", "/reset-password"]);
const scopedRoleRedirects = new Set(["teacher", "student", "parent", "provider", "individual"]);

function SuspendedApp({ children }: { children: ReactNode }) {
  return <Suspense fallback={<PageLoader />}>{children}</Suspense>;
}

const scopedAppRoutes: ScopedAppRouteConfig[] = [
  {
    segment: "t",
    canAccess: (user) => user.role === "teacher" || user.role === "admin",
    render: () => (
      <SuspendedApp>
        <TeacherApp />
      </SuspendedApp>
    ),
  },
  {
    segment: "s",
    canAccess: (user) => user.role === "student",
    render: () => (
      <SuspendedApp>
        <StudentApp />
      </SuspendedApp>
    ),
  },
  {
    segment: "p",
    canAccess: (user) => user.role === "parent",
    render: () => (
      <SuspendedApp>
        <ParentApp />
      </SuspendedApp>
    ),
  },
  {
    segment: "pv",
    canAccess: (_user, isProviderOwner) => isProviderOwner,
    render: () => (
      <SuspendedApp>
        <ProviderApp />
      </SuspendedApp>
    ),
  },
  {
    segment: "i",
    canAccess: (user) => user.role === "individual",
    render: () => (
      <SuspendedApp>
        <IndividualApp />
      </SuspendedApp>
    ),
  },
];

function getRouteSegment(pathname: string) {
  return pathname.split("/").filter(Boolean)[0] ?? "";
}

function getScopedAppRoute(segment: string) {
  return scopedAppRoutes.find((route) => route.segment === segment) ?? null;
}

function shouldRedirectToScopedHome(pathname: string, user: StoredAuthUser) {
  return (
    pathname === "/" ||
    publicAuthPaths.has(pathname) ||
    Boolean(user.role && scopedRoleRedirects.has(user.role))
  );
}

function ScopedAppRouteGate({
  defaultRoute,
  isProviderOwner,
  route,
  user,
}: {
  defaultRoute: string;
  isProviderOwner: boolean;
  route: ScopedAppRouteConfig;
  user: StoredAuthUser;
}) {
  if (!route.canAccess(user, isProviderOwner)) {
    return <Navigate to={defaultRoute} replace />;
  }

  return route.render();
}

function AuthenticatedRoleRouter({ token, user }: AuthenticatedRoleRouterProps) {
  const location = useLocation();
  const pathname = location.pathname;
  const segment = getRouteSegment(pathname);
  const defaultRoute = getDefaultRouteForUser(user);
  const isProviderOwner = user.role === "provider" && Boolean(user.is_super_admin);
  const scopedRoute = getScopedAppRoute(segment);

  if (user.role === "provider" && !isProviderOwner) {
    return <ProviderOwnerAccessDenied />;
  }

  if (scopedRoute) {
    return (
      <ScopedAppRouteGate
        defaultRoute={defaultRoute}
        isProviderOwner={isProviderOwner}
        route={scopedRoute}
        user={user}
      />
    );
  }

  if (segment === "saas") {
    if (!isProviderOwner) {
      return <Navigate to={defaultRoute} replace />;
    }
    return <AdminShellApp token={token} user={user} />;
  }

  if (shouldRedirectToScopedHome(pathname, user)) {
    return <Navigate to={defaultRoute} replace />;
  }

  return <AdminShellApp token={token} user={user} />;
}

type AdminNavigate = ReturnType<typeof useNavigate>;
type AdminTranslation = ReturnType<typeof useTranslation>["t"];
type ModuleState = ReturnType<typeof createAdminModuleState>;

interface AdminSearchController {
  close: () => void;
  debouncedQuery: string;
  isError: boolean;
  isLoading: boolean;
  isOpen: boolean;
  query: string;
  ref: RefObject<HTMLDivElement>;
  results: SearchResultItem[];
  retry: () => void;
  selectResult: (result: SearchResultItem) => void;
  updateQuery: (value: string) => void;
}

interface ProfileMenuController {
  close: () => void;
  initials: string;
  isOpen: boolean;
  logout: () => void;
  name: string;
  openRoute: (path: string) => void;
  ref: RefObject<HTMLDivElement>;
  toggle: () => void;
}

function useAppearanceSettings(token: string | null) {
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
}

function getAdminPageNavigationPath(pageLabel: AdminPageLabel, moduleState: ModuleState) {
  if (!isAdminPageVisible(pageLabel, adminHeaderKeysByPage, moduleState)) {
    return getFirstVisibleAdminRoute(adminHeaderKeysByPage, moduleState, "Dashboard");
  }

  const pagePath = adminPageToPathMap[pageLabel];
  const firstKey = getVisibleAdminSubpageKeys(
    pageLabel,
    adminHeaderKeysByPage[pageLabel],
    moduleState,
  )[0];
  return `/${pagePath}${firstKey ? `/${firstKey}` : ""}`;
}

function getAdminSubpageNavigationPath(
  activePage: AdminPageLabel,
  key: string,
  moduleState: ModuleState,
) {
  return isAdminSubpageVisible(activePage, key, moduleState)
    ? `/${adminPageToPathMap[activePage]}/${key}`
    : null;
}

function resolveActiveAdminSubPage(pathname: string, activePage: AdminPageLabel) {
  const parts = pathname.split("/").filter(Boolean);
  const routeKey = parts[1];
  const routeButton = routeKey
    ? headerButtonsConfig[activePage]?.find((button) => button.key === routeKey)
    : null;

  return routeButton?.label ?? headerButtonsConfig[activePage]?.[0]?.label ?? "";
}

function getUserInitials(name: string) {
  return name
    .split(" ")
    .map((word) => word[0] ?? "")
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function useAdminSearchController(navigate: AdminNavigate): AdminSearchController {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const adminSearch = useAdminSearch(debouncedQuery);
  const hasSearchTerm = debouncedQuery.length >= 2;

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const updateQuery = (value: string) => {
    setQuery(value);
    if (timerRef.current) clearTimeout(timerRef.current);
    const normalizedValue = value.trim();
    if (normalizedValue.length < 2) {
      setDebouncedQuery("");
      setIsOpen(false);
      return;
    }
    timerRef.current = setTimeout(() => {
      setDebouncedQuery(normalizedValue);
      setIsOpen(true);
    }, 300);
  };

  return {
    close: () => setIsOpen(false),
    debouncedQuery,
    isError: adminSearch.isError && hasSearchTerm,
    isLoading: adminSearch.isFetching && hasSearchTerm,
    isOpen,
    query,
    ref,
    results: adminSearch.data ?? [],
    retry: () => {
      adminSearch.refetch();
    },
    selectResult: (result) => {
      if (!result.path) return;
      setIsOpen(false);
      setQuery("");
      setDebouncedQuery("");
      navigate(result.path);
    },
    updateQuery,
  };
}

function useProfileMenuController(
  navigate: AdminNavigate,
  t: AdminTranslation,
  user: StoredAuthUser,
): ProfileMenuController {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const name = user.name || user.email || t("common.user", "User");

  return {
    close: () => setIsOpen(false),
    initials: getUserInitials(name),
    isOpen,
    logout: () => {
      setIsOpen(false);
      logoutAuthSession()
        .catch(() => undefined)
        .finally(() => navigate("/login"));
    },
    name,
    openRoute: (path) => {
      setIsOpen(false);
      navigate(path);
    },
    ref,
    toggle: () => setIsOpen((current) => !current),
  };
}

function useOutsideDismiss(search: AdminSearchController, profile: ProfileMenuController) {
  useEffect(() => {
    if (!(profile.isOpen || search.isOpen)) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (profile.ref.current && !profile.ref.current.contains(target)) profile.close();
      if (search.ref.current && !search.ref.current.contains(target)) search.close();
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [profile, search]);
}

function getRightRailItems({
  handlePageChange,
  moduleState,
  railActivePage,
  user,
}: {
  handlePageChange: (pageLabel: AdminPageLabel) => void;
  moduleState: ModuleState;
  railActivePage: AdminPageLabel;
  user: StoredAuthUser;
}) {
  return adminRightRailConfig
    .filter((item) => {
      if (!isAdminPageVisible(item.pageLabel, adminHeaderKeysByPage, moduleState)) return false;
      if (user.role === "provider") return item.pageLabel === "SaaS Admin";
      return !item.superAdminOnly || Boolean(user.is_super_admin);
    })
    .map<RightRailItem>((item) => ({
      accent: item.accent,
      active: railActivePage === item.pageLabel,
      color: item.color,
      icon: item.icon,
      label: item.railLabel,
      onClick: () => handlePageChange(item.pageLabel),
    }));
}

function resolveActiveWindowItem(
  footerDock: ReturnType<typeof useFooterAppManager>,
  footerApps: FooterAppItem[],
  pathname: string,
) {
  const activeItem = footerDock.activeItem;
  if (activeItem?.render || (activeItem?.route && matchesFooterAppPath(pathname, activeItem))) {
    return activeItem;
  }

  return footerApps.find((item) => matchesFooterAppPath(pathname, item)) ?? null;
}

function useFooterShellController(user: StoredAuthUser, pathname: string, navigate: AdminNavigate) {
  const footerAppRole: FooterAppShellRole = user.role === "provider" ? "provider" : "admin";
  const updateFooterAppPreference = useUpdateAnyFooterAppPreference(footerAppRole);
  const { appConfigs, footerApps } = useMemo(
    () => createFooterAppPlatform(footerAppRole),
    [footerAppRole],
  );
  const footerDock = useFooterAppManager({
    items: footerApps,
    pathname,
    navigate,
    defaultBasePath: "/dashboard/overview",
  });
  const activeFooterAppConfig = resolveActiveFooterAppConfig(
    pathname,
    footerDock.activeItemId,
    appConfigs,
  );
  const activeFooterAppId = activeFooterAppConfig?.id ?? null;
  const activeFooterAppTab = resolveActiveFooterAppTab(pathname, activeFooterAppId, appConfigs);

  return {
    activeFooterAppConfig,
    activeFooterAppId,
    activeFooterAppTab,
    activeWindowItem: resolveActiveWindowItem(footerDock, footerApps, pathname),
    appConfigs,
    footerApps,
    footerDock,
    handleFooterAppTabChange: (appId: FooterAppId, tabId: string) => {
      const app = appConfigs[appId];
      const tab = app.tabs.find((item) => item.id === tabId) ?? app.tabs[0];
      if (!tab) return;
      navigate(tab.route);
      updateFooterAppPreference.mutate({ appId, payload: { last_tab_id: tab.id } });
    },
    openActiveFooterRoute: () => {
      navigate(
        activeFooterAppTab?.route || activeFooterAppConfig?.tabs[0]?.route || "/dashboard/overview",
      );
    },
    openFooterSettings: () => {
      if (activeFooterAppConfig) navigate(activeFooterAppConfig.settingsRoute);
    },
  };
}

function useAdminNavigationController({
  activeFooterAppConfig,
  footerBasePath,
  navigate,
  pathname,
  user,
}: {
  activeFooterAppConfig: ReturnType<typeof resolveActiveFooterAppConfig>;
  footerBasePath: string;
  navigate: AdminNavigate;
  pathname: string;
  user: StoredAuthUser;
}) {
  const moduleConfigQuery = useModuleConfig();
  const moduleState = useMemo(
    () => createAdminModuleState(moduleConfigQuery.data, moduleConfigQuery.isSuccess),
    [moduleConfigQuery.data, moduleConfigQuery.isSuccess],
  );
  const activePage = useMemo(() => resolveAdminPageFromPath(pathname), [pathname]);
  const activeSubPage = useMemo(
    () => resolveActiveAdminSubPage(pathname, activePage),
    [activePage, pathname],
  );
  const handlePageChange = (pageLabel: AdminPageLabel) => {
    navigate(getAdminPageNavigationPath(pageLabel, moduleState));
  };
  const handleSubPageChange = (key: string) => {
    const path = getAdminSubpageNavigationPath(activePage, key, moduleState);
    if (path) navigate(path);
  };
  const isModuleBlockedPath =
    moduleConfigQuery.isSuccess &&
    !activeFooterAppConfig &&
    !isAdminPathEnabled(pathname, adminHeaderKeysByPage, moduleState);

  useEffect(() => {
    if (!isModuleBlockedPath) return;
    navigate(getFirstVisibleAdminRoute(adminHeaderKeysByPage, moduleState, activePage), {
      replace: true,
    });
  }, [activePage, isModuleBlockedPath, moduleState, navigate]);

  const railActivePage = useMemo(
    () => resolveAdminPageFromPath(activeFooterAppConfig ? footerBasePath : pathname),
    [activeFooterAppConfig, footerBasePath, pathname],
  );
  const activeHeaderButtons = useMemo(
    () =>
      (headerButtonsConfig[activePage] || []).filter((button) =>
        isAdminSubpageVisible(activePage, button.key, moduleState),
      ),
    [activePage, moduleState],
  );

  return {
    activeHeaderButtons,
    activePage,
    activeSubPage,
    handlePageChange,
    handleSubPageChange,
    isModuleBlockedPath,
    rightRailItems: getRightRailItems({ handlePageChange, moduleState, railActivePage, user }),
  };
}

function useShellNotifications(user: StoredAuthUser, t: AdminTranslation) {
  const [isOpen, setIsOpen] = useState(false);
  const canUseSchoolNotifications = user.role !== "provider" && Boolean(user.school_id);
  const { data: shellNotifications = [] } = useNotifications(canUseSchoolNotifications);
  useRealtimeNotifications(canUseSchoolNotifications);
  const unreadCount = canUseSchoolNotifications
    ? shellNotifications.filter((notification) => !notification.read).length
    : 0;

  return {
    canUseSchoolNotifications,
    close: () => setIsOpen(false),
    description: t("notifications.schoolScopeRequired", {
      defaultValue:
        "Notifications require a school-scoped account. Provider owner alerts are not backed by the notifications API yet.",
    }),
    isOpen,
    label:
      unreadCount > 0
        ? t("notifications.openWithUnread", {
            count: unreadCount,
            defaultValue: `Open notifications (${unreadCount} unread)`,
          })
        : t("notifications.open", { defaultValue: "Open notifications" }),
    open: () => setIsOpen(true),
    title: t("notifications.unavailable", {
      defaultValue: "Notifications are unavailable",
    }),
    unreadCount,
  };
}

function useAdminShellController({ token, user }: AuthenticatedRoleRouterProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  useAppearanceSettings(token);
  const search = useAdminSearchController(navigate);
  const profile = useProfileMenuController(navigate, t, user);
  useOutsideDismiss(search, profile);
  const footer = useFooterShellController(user, location.pathname, navigate);
  const navigation = useAdminNavigationController({
    activeFooterAppConfig: footer.activeFooterAppConfig,
    footerBasePath: footer.footerDock.basePath,
    navigate,
    pathname: location.pathname,
    user,
  });
  const notifications = useShellNotifications(user, t);

  return {
    desktopSidebarOpen,
    footer,
    language: i18n.language,
    navigation,
    notifications,
    profile,
    search,
    t,
    toggleSidebar: () => setDesktopSidebarOpen((current) => !current),
    user,
  };
}

type AdminShellController = ReturnType<typeof useAdminShellController>;

function AdminRoutes({
  appConfigs,
  isModuleBlockedPath,
  t,
}: {
  appConfigs: ReturnType<typeof createFooterAppPlatform>["appConfigs"];
  isModuleBlockedPath: boolean;
  t: AdminTranslation;
}) {
  if (isModuleBlockedPath) return <PageLoader />;

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard/overview" replace />} />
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
            <FooterAppRouteFallback appConfigs={appConfigs} defaultRoute="/dashboard/overview" />
          }
        />
        <Route path="/admin/apps/:appId/:tabId" element={<div className="flex h-full w-full" />} />
        <Route
          path="*"
          element={<div className="p-8">{t("common.pageNotFound", "Page Not Found")}</div>}
        />
      </Routes>
    </Suspense>
  );
}

function FooterWindowBody({
  footer,
  routeContent,
}: {
  footer: AdminShellController["footer"];
  routeContent: ReactElement;
}) {
  if (footer.activeFooterAppId) {
    return (
      <FooterAppsPanel
        appConfigs={footer.appConfigs}
        appId={footer.activeFooterAppId}
        activeTabId={footer.activeFooterAppTab?.id || footer.activeFooterAppConfig?.tabs[0]?.id}
      />
    );
  }

  return footer.activeWindowItem?.render ? footer.activeWindowItem.render() : routeContent;
}

function AdminShellContent({ controller }: { controller: AdminShellController }) {
  const { footer, navigation, t } = controller;
  const activeWindowItem = footer.activeWindowItem;
  const routeContent = (
    <AdminRoutes
      appConfigs={footer.appConfigs}
      isModuleBlockedPath={navigation.isModuleBlockedPath}
      t={t}
    />
  );

  if (!activeWindowItem) return routeContent;

  return (
    <FooterAppWindowFrame
      item={activeWindowItem}
      isMaximized={footer.footerDock.maximized}
      onMinimize={footer.footerDock.minimizeActiveApp}
      onToggleMaximize={footer.footerDock.toggleMaximized}
      onClose={() => footer.footerDock.closeApp(activeWindowItem.id)}
      onSettings={footer.activeFooterAppConfig ? footer.openFooterSettings : null}
    >
      <FooterWindowBody footer={footer} routeContent={routeContent} />
    </FooterAppWindowFrame>
  );
}

function AdminFooterHeader({ controller }: { controller: AdminShellController }) {
  const { footer } = controller;
  const config = footer.activeFooterAppConfig;
  const appId = footer.activeFooterAppId;
  if (!(config && appId)) return null;

  const items = config.tabs.map((tab) => ({
    icon: tab.icon,
    key: tab.id,
    label: tab.label,
  }));

  return (
    <div className="flex min-w-0 items-center gap-3">
      <button
        type="button"
        onClick={footer.openActiveFooterRoute}
        className="btn-magnetic flex shrink-0 items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-xs font-black uppercase tracking-[0.16em] text-white shadow-sm md:rounded-2xl md:px-4 md:text-sm"
      >
        <config.icon className="h-7 w-7 shrink-0" />
        <span>{config.title}</span>
      </button>
      <SubnavTabs
        items={items}
        activeKey={footer.activeFooterAppTab?.id || config.tabs[0]?.id || ""}
        onSelect={(key) => footer.handleFooterAppTabChange(appId, key)}
      />
    </div>
  );
}

function AdminSubnavHeader({ controller }: { controller: AdminShellController }) {
  const { navigation } = controller;
  const items = navigation.activeHeaderButtons.map((button) => ({
    icon: button.icon,
    key: button.key,
    label: button.label,
  }));
  const activeKey =
    navigation.activeHeaderButtons.find((item) => item.label === navigation.activeSubPage)?.key ||
    navigation.activeHeaderButtons[0]?.key ||
    "";

  return (
    <SubnavTabs items={items} activeKey={activeKey} onSelect={navigation.handleSubPageChange} />
  );
}

function AdminHeaderLeft({ controller }: { controller: AdminShellController }) {
  return controller.footer.activeFooterAppConfig && controller.footer.activeFooterAppId ? (
    <AdminFooterHeader controller={controller} />
  ) : (
    <AdminSubnavHeader controller={controller} />
  );
}

function SearchStatusPanel({ search, t }: { search: AdminSearchController; t: AdminTranslation }) {
  if (search.isLoading) {
    return (
      <div className="flex items-center gap-3 px-4 py-4 text-sm text-gray-500">
        <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
        {t("common.loading", "Loading...")}
      </div>
    );
  }

  if (search.isError) {
    return (
      <div className="space-y-3 px-4 py-4 text-sm text-gray-500">
        <p>{t("common.error_loading", "Failed to load data")}</p>
        <button
          type="button"
          onClick={search.retry}
          className="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50"
        >
          {t("common.retry", "Retry")}
        </button>
      </div>
    );
  }

  return null;
}

function SearchResultButton({
  result,
  search,
}: {
  result: SearchResultItem;
  search: AdminSearchController;
}) {
  return (
    <button
      type="button"
      disabled={!result.path}
      className={`flex w-full items-center gap-3 px-4 py-2.5 text-start ${
        result.path ? "cursor-pointer hover:bg-gray-50" : "cursor-not-allowed opacity-60"
      }`}
      onClick={() => search.selectResult(result)}
    >
      <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-indigo-600">
        {result.type}
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-gray-900">{result.name}</p>
        {result.email ? <p className="truncate text-xs text-gray-500">{result.email}</p> : null}
      </div>
    </button>
  );
}

function SearchResultsPanel({ search, t }: { search: AdminSearchController; t: AdminTranslation }) {
  const statusPanel = <SearchStatusPanel search={search} t={t} />;
  if (search.isLoading || search.isError) return statusPanel;

  return search.results.length > 0 ? (
    search.results.map((result) => (
      <SearchResultButton key={`${result.type}-${result.id}`} result={result} search={search} />
    ))
  ) : (
    <div className="px-4 py-4 text-center text-sm text-gray-500">
      {t("common.no_results", "No results")}
    </div>
  );
}

function AdminSearchBox({ search, t }: { search: AdminSearchController; t: AdminTranslation }) {
  return (
    <div className="relative" ref={search.ref}>
      <Search
        className="absolute inset-s-2 top-1/2 h-3 w-3 -translate-y-1/2 text-gray-400 sm:inset-s-3 sm:h-3.5 sm:w-3.5 xl:h-4 xl:w-4"
        aria-hidden="true"
      />
      <input
        type="text"
        placeholder={t("common.search", "Search")}
        aria-label={t("common.search", "Search")}
        value={search.query}
        onChange={(event) => search.updateQuery(event.target.value)}
        className="w-20 rounded-full border border-gray-200 bg-white py-1 ps-6 pe-2 text-[10px] shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500 sm:w-28 sm:py-1.5 sm:ps-8 sm:pe-3 sm:text-xs lg:w-36 xl:w-56 xl:py-2 xl:ps-10 xl:text-sm"
      />
      {search.isOpen ? (
        <div className="absolute inset-s-0 top-full z-50 mt-1 max-h-80 w-72 overflow-y-auto rounded-xl border border-gray-100 bg-white py-1 shadow-lg">
          <SearchResultsPanel search={search} t={t} />
        </div>
      ) : null}
    </div>
  );
}

function NotificationBell({
  notifications,
}: {
  notifications: AdminShellController["notifications"];
}) {
  return (
    <button
      type="button"
      onClick={notifications.open}
      aria-label={notifications.label}
      className="relative cursor-pointer text-gray-500 hover:text-gray-700"
    >
      <Bell className="h-4 w-4 xl:h-5 xl:w-5" aria-hidden="true" />
      {notifications.unreadCount > 0 ? (
        <span className="absolute -top-0.5 -inset-e-0.5 h-1.5 w-1.5 rounded-full border-2 border-[#F4F5F7] bg-red-500 xl:h-2 xl:w-2">
          <span className="sr-only">{notifications.label}</span>
        </span>
      ) : null}
    </button>
  );
}

function ProfileMenuButton({
  destructive = false,
  icon: Icon,
  label,
  onClick,
}: {
  destructive?: boolean;
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}) {
  const toneClassName = destructive
    ? "text-red-600 hover:bg-red-50"
    : "text-gray-700 hover:bg-gray-50";

  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-sm transition-colors ${toneClassName}`}
    >
      <Icon className={`h-4 w-4 ${destructive ? "" : "text-gray-400"}`} aria-hidden="true" />
      {label}
    </button>
  );
}

function ProfileDropdown({
  profile,
  t,
  user,
}: {
  profile: ProfileMenuController;
  t: AdminTranslation;
  user: StoredAuthUser;
}) {
  return profile.isOpen ? (
    <div
      role="menu"
      aria-label={t("nav.userMenu", "User menu")}
      className="absolute inset-e-0 top-full z-100 mt-2 w-56 rounded-xl border border-gray-100 bg-white py-1 shadow-lg"
    >
      <div className="border-b border-gray-100 px-4 py-3">
        <p className="truncate text-sm font-semibold text-gray-900">{profile.name}</p>
        <p className="truncate text-xs text-gray-500">{user.email || ""}</p>
        {user.role ? (
          <span className="mt-1 inline-block rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium capitalize text-indigo-600">
            {user.role}
          </span>
        ) : null}
      </div>
      <ProfileMenuButton
        icon={User}
        label={t("nav.profile")}
        onClick={() => profile.openRoute("/profile")}
      />
      <ProfileMenuButton
        icon={Settings}
        label={t("nav.settings")}
        onClick={() => profile.openRoute("/settings")}
      />
      <hr className="my-1 border-gray-100 border-t" />
      <ProfileMenuButton
        destructive
        icon={LogOut}
        label={t("nav.logout")}
        onClick={profile.logout}
      />
    </div>
  ) : null;
}

function ProfileMenu({
  profile,
  t,
  user,
}: {
  profile: ProfileMenuController;
  t: AdminTranslation;
  user: StoredAuthUser;
}) {
  return (
    <div className="relative" ref={profile.ref}>
      <button
        type="button"
        onClick={profile.toggle}
        aria-haspopup="true"
        aria-expanded={profile.isOpen}
        aria-label={t("nav.userMenu", "User menu")}
        className="flex cursor-pointer items-center gap-2"
      >
        <div
          className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm xl:h-8 xl:w-8 xl:text-sm"
          style={{ backgroundColor: "var(--app-primary, #4F46E5)" }}
        >
          {profile.initials}
        </div>
        <span className="hidden text-xs font-medium text-gray-700 xl:block xl:text-sm">
          {profile.name}
        </span>
        <ChevronDown
          className={`hidden h-3 w-3 text-gray-500 transition-transform xl:block xl:h-4 xl:w-4 ${
            profile.isOpen ? "rotate-180" : ""
          }`}
        />
      </button>
      <ProfileDropdown profile={profile} t={t} user={user} />
    </div>
  );
}

function AdminHeaderActions({ controller }: { controller: AdminShellController }) {
  return (
    <div className="flex shrink-0 items-center gap-2 sm:gap-3 xl:gap-4">
      <AdminSearchBox search={controller.search} t={controller.t} />
      <NotificationBell notifications={controller.notifications} />
      <ProfileMenu profile={controller.profile} t={controller.t} user={controller.user} />
    </div>
  );
}

function AdminHeader({ controller }: { controller: AdminShellController }) {
  return (
    <header className="relative z-20 shrink-0 px-2 pt-2 pb-2 md:px-1 md:pt-1 md:pb-4">
      <div
        className="glass-header flex flex-row items-center justify-between gap-2 rounded-2xl p-2 md:gap-4 md:rounded-3xl md:p-3"
        style={{ color: "var(--app-header-text, #1e73eb)" }}
      >
        <AdminHeaderLeft controller={controller} />
        <AdminHeaderActions controller={controller} />
      </div>
    </header>
  );
}

function AdminMainArea({ controller }: { controller: AdminShellController }) {
  const { footer, navigation } = controller;

  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <main id="main-content" className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <AdminShellContent controller={controller} />
        </main>
        <ActionToolbar
          expanded={footer.footerDock.expanded}
          onToggle={footer.footerDock.toggleExpanded}
          actions={footer.footerApps}
          minimizedActions={footer.footerDock.minimizedItems}
          activeActionId={footer.footerDock.activeItemId}
          onActionSelect={footer.footerDock.openApp}
          onActionClose={footer.footerDock.closeApp}
          primaryLabel={footer.activeFooterAppConfig?.title || navigation.activePage}
          onPrimaryAction={
            footer.activeFooterAppId
              ? footer.openActiveFooterRoute
              : () => navigation.handlePageChange(navigation.activePage)
          }
        />
      </div>
      <RightSidebarRail
        isOpen={controller.desktopSidebarOpen}
        language={controller.language}
        items={navigation.rightRailItems}
        onToggle={controller.toggleSidebar}
      />
    </div>
  );
}

function AdminNotificationDrawer({ controller }: { controller: AdminShellController }) {
  const { notifications } = controller;

  return (
    <NotificationDrawer isOpen={notifications.isOpen} onClose={notifications.close}>
      {notifications.canUseSchoolNotifications ? (
        <NotificationCenterPanel variant="drawer" onClose={notifications.close} />
      ) : (
        <NotificationUnavailablePanel
          title={notifications.title}
          description={notifications.description}
          onClose={notifications.close}
        />
      )}
    </NotificationDrawer>
  );
}

function AdminShellLayout({ controller }: { controller: AdminShellController }) {
  return (
    <div
      className="relative flex h-screen flex-col overflow-hidden font-sans text-sm md:text-base"
      style={{ backgroundColor: "transparent" }}
    >
      <div className="bg-mesh-light">
        <div className="bg-dot-pattern" />
      </div>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-200 focus:top-2 focus:inset-s-2 focus:rounded-lg focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        style={{ backgroundColor: "var(--app-primary, #4F46E5)" }}
      >
        {controller.t("common.skipToMainContent", "Skip to main content")}
      </a>
      <AdminHeader controller={controller} />
      <AdminMainArea controller={controller} />
      <AdminNotificationDrawer controller={controller} />
    </div>
  );
}

function AdminShellApp(props: AuthenticatedRoleRouterProps) {
  const controller = useAdminShellController(props);
  return <AdminShellLayout controller={controller} />;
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
