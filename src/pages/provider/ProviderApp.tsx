import {
  Activity,
  BarChart2,
  Bell,
  Building2,
  CreditCard,
  Globe2,
  LifeBuoy,
  LogOut,
  Megaphone,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserRound,
  Users,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import {
  lazy,
  Suspense,
  type ElementType,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";

import NotificationDrawer from "../../components/NotificationDrawer";
import {
  ActionToolbar,
  RightSidebarRail,
  SubnavTabs,
  WorkspaceShell,
} from "../../components/workspace-shell";
import apiClient from "../../lib/api-client";
import { clearAuthSession, useAuthSession } from "../../lib/auth-session";
import type { SearchResultItem } from "../../types";
import { providerGet } from "./api";
import { PageLoader, PROVIDER_THEME_PRESET } from "./ui";

const ProviderOverview = lazy(() => import("./Overview"));
const ProviderSchools = lazy(() => import("./Schools"));
const ProviderClients = lazy(() => import("./Clients"));
const ProviderBilling = lazy(() => import("./Billing"));
const ProviderGrowth = lazy(() => import("./Growth"));
const ProviderAnalytics = lazy(() => import("./Analytics"));
const ProviderBroadcasts = lazy(() => import("./Broadcasts"));
const ProviderSupport = lazy(() => import("./Support"));
const ProviderCompliance = lazy(() => import("./Compliance"));
const ProviderMarketplace = lazy(() => import("./Marketplace"));
const ProviderSettings = lazy(() => import("./SettingsPage"));

const pageToPathMap: Record<string, string> = {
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
};

const headerButtonsConfig: Record<
  string,
  { icon: ElementType; label: string; key: string }[]
> = {
  Overview: [
    { icon: Sparkles, label: "Dashboard", key: "dashboard" },
    { icon: ShieldCheck, label: "Alerts", key: "alerts" },
    { icon: Activity, label: "Activity", key: "activity" },
  ],
  Schools: [
    { icon: Building2, label: "Portfolio", key: "all" },
    { icon: CreditCard, label: "Lifecycle", key: "lifecycle" },
    { icon: TrendingUp, label: "Utilization", key: "usage" },
  ],
  Clients: [
    { icon: Users, label: "Directory", key: "directory" },
    { icon: UserRound, label: "Individuals", key: "individuals" },
    { icon: ShieldCheck, label: "Identity", key: "identity" },
  ],
  Billing: [
    { icon: CreditCard, label: "Revenue", key: "revenue" },
    { icon: Activity, label: "Invoices", key: "invoices" },
    { icon: Sparkles, label: "Plans", key: "plans" },
  ],
  Growth: [
    { icon: TrendingUp, label: "Funnel", key: "funnel" },
    { icon: Globe2, label: "Sources", key: "sources" },
    { icon: Activity, label: "Trend", key: "trend" },
  ],
  Analytics: [
    { icon: BarChart2, label: "Adoption", key: "adoption" },
    { icon: CreditCard, label: "Revenue", key: "revenue" },
    { icon: Building2, label: "Top Schools", key: "schools" },
  ],
  Broadcasts: [
    { icon: Megaphone, label: "Composer", key: "composer" },
    { icon: Activity, label: "History", key: "history" },
  ],
  Support: [
    { icon: LifeBuoy, label: "Queue", key: "tickets" },
    { icon: ShieldCheck, label: "Resolution", key: "resolution" },
  ],
  Compliance: [
    { icon: ShieldCheck, label: "Overview", key: "overview" },
    { icon: Activity, label: "Reports", key: "reports" },
  ],
  Marketplace: [
    { icon: Globe2, label: "Modules", key: "modules" },
    { icon: Sparkles, label: "Featured", key: "featured" },
  ],
  Settings: [
    { icon: Settings, label: "Profile", key: "profile" },
    { icon: Sparkles, label: "Theme", key: "theme" },
    { icon: ShieldCheck, label: "Integrations", key: "integrations" },
  ],
};

export default function ProviderApp() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuthSession();

  const { data: settings } = useQuery({
    queryKey: ["provider", "settings", "theme"],
    queryFn: () =>
      providerGet<{ theme?: Partial<typeof PROVIDER_THEME_PRESET> }>(
        "/provider/settings/overview",
      ),
    staleTime: 1000 * 60 * 10,
  });

  useEffect(() => {
    document.dir = i18n.language === "ar" ? "rtl" : "ltr";
  }, [i18n.language]);

  const theme = useMemo(
    () => ({
      ...PROVIDER_THEME_PRESET,
      ...(settings?.theme ?? {}),
    }),
    [settings?.theme],
  );

  useEffect(() => {
    const root = document.documentElement;
    const entries = [
      ["--app-primary", theme.primary],
      ["--app-primary-glow", theme.primaryGlow],
      ["--app-page-bg", theme.pageBg],
      ["--app-header-bg", theme.headerBg],
      ["--app-sidebar-bg", theme.sidebarBg],
      ["--app-sidebar-accent", theme.sidebarAccent],
      ["--app-text", theme.text],
      ["--app-text-muted", theme.textMuted],
      ["--app-border", theme.border],
      ["--app-glass-border", theme.glassBorder],
      ["--app-glass-shadow", theme.glassShadow],
      ["--app-subnav-bg", theme.subnavBg],
      ["--app-subnav-text", theme.subnavText],
      ["--app-footer-bg", theme.footerBg],
      ["--app-footer-text", theme.footerText],
      ["--token-canvas", theme.pageBg],
      ["--blur-glass", "28px"],
      ["--motion-fast", "220ms"],
      ["--motion-base", "340ms"],
      ["--motion-slow", "480ms"],
    ] as const;

    const previous = entries.map(([key]) => [key, root.style.getPropertyValue(key)] as const);
    entries.forEach(([key, value]) => root.style.setProperty(key, value));

    return () => {
      previous.forEach(([key, value]) => {
        if (value) {
          root.style.setProperty(key, value);
        } else {
          root.style.removeProperty(key);
        }
      });
    };
  }, [theme]);

  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [showQuickActions, setShowQuickActions] = useState(false);
  const [isNotificationDrawerOpen, setIsNotificationDrawerOpen] =
    useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);

  const profileDropdownRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activePage = useMemo(() => {
    const segment = location.pathname.split("/").filter(Boolean)[1];
    return (
      Object.entries(pageToPathMap).find(([, path]) => path === segment)?.[0] ||
      "Overview"
    );
  }, [location.pathname]);

  const activeSubPage = useMemo(() => {
    const parts = location.pathname.split("/").filter(Boolean);
    if (parts.length > 2) {
      return (
        headerButtonsConfig[activePage]?.find((item) => item.key === parts[2])
          ?.key ||
        headerButtonsConfig[activePage]?.[0]?.key ||
        "dashboard"
      );
    }
    return headerButtonsConfig[activePage]?.[0]?.key || "dashboard";
  }, [activePage, location.pathname]);

  useEffect(() => {
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        profileDropdownRef.current &&
        !profileDropdownRef.current.contains(event.target as Node)
      ) {
        setProfileDropdownOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setSearchOpen(false);
      }
    };

    if (profileDropdownOpen || searchOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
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
        .then((response) => {
          setSearchResults(response.data?.data || []);
          setSearchOpen(true);
        })
        .catch(() => {
          setSearchResults([]);
          setSearchOpen(true);
        });
    }, 250);
  };

  const userName = user.name || user.email || "Provider Operator";
  const userInitials = userName
    .split(" ")
    .map((word) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const handlePageChange = (pageLabel: string) => {
    const pagePath = pageToPathMap[pageLabel];
    const firstKey = headerButtonsConfig[pageLabel]?.[0]?.key || "";
    navigate(`/pv/${pagePath}/${firstKey}`);
  };

  const handleSubPageChange = (key: string) => {
    navigate(`/pv/${pageToPathMap[activePage]}/${key}`);
  };

  const rightRailItems = [
    { icon: Sparkles, label: "Overview", color: "text-cyan-200" },
    { icon: Building2, label: "Schools", color: "text-amber-200" },
    { icon: Users, label: "Clients", color: "text-sky-200" },
    { icon: CreditCard, label: "Billing", color: "text-emerald-200" },
    { icon: TrendingUp, label: "Growth", color: "text-teal-200" },
    { icon: BarChart2, label: "Analytics", color: "text-indigo-200" },
    {
      icon: Megaphone,
      label: "Broadcasts",
      color: "text-rose-200",
      accent: true,
    },
    { icon: LifeBuoy, label: "Support", color: "text-orange-200" },
    { icon: ShieldCheck, label: "Compliance", color: "text-lime-200" },
    { icon: Globe2, label: "Marketplace", color: "text-slate-200" },
    { icon: Settings, label: "Settings", color: "text-zinc-200" },
  ].map((item) => ({
    ...item,
    active: activePage === item.label,
    onClick: () => handlePageChange(item.label),
  }));

  const quickActions = [
    {
      icon: Building2,
      label: "Schools",
      onClick: () => navigate("/pv/schools/all"),
    },
    {
      icon: UserRound,
      label: "Individuals",
      onClick: () => navigate("/pv/clients/individuals"),
    },
    {
      icon: Megaphone,
      label: "Broadcasts",
      onClick: () => navigate("/pv/broadcasts/composer"),
    },
    {
      icon: LifeBuoy,
      label: "Support",
      onClick: () => navigate("/pv/support/tickets"),
    },
    {
      icon: CreditCard,
      label: "Billing",
      onClick: () => navigate("/pv/billing/revenue"),
    },
    {
      icon: Settings,
      label: "Settings",
      onClick: () => navigate("/pv/settings/profile"),
    },
  ];

  const header = (
    <header className="relative z-20 shrink-0 px-2 pt-2 pb-2 md:px-1 md:pt-1 md:pb-4">
      <div
        className="glass-header flex flex-row items-center justify-between gap-3 rounded-[2rem] border border-white/6 p-2 md:p-3"
        style={{ color: "var(--app-text)" }}
      >
        <div className="flex items-center gap-3">
          <SubnavTabs
            items={headerButtonsConfig[activePage] || []}
            activeKey={activeSubPage}
            onSelect={handleSubPageChange}
          />
          <div className="hidden rounded-full border border-white/10 bg-white/6 px-3 py-1 text-[10px] font-semibold tracking-[0.22em] text-[var(--app-text-muted)] uppercase lg:inline-flex">
            Operating Plane
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3 xl:gap-4">
          <div className="relative" ref={searchRef}>
            <Search className="absolute inset-s-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400 sm:inset-s-3 sm:h-3.5 sm:w-3.5 xl:h-4 xl:w-4" />
            <input
              type="text"
              placeholder={t("common.search")}
              aria-label="Search"
              value={searchQuery}
              onChange={(event) => handleSearchChange(event.target.value)}
              className="w-24 rounded-full border border-white/10 bg-black/20 py-1 pe-2 ps-6 text-[10px] text-[var(--app-text)] shadow-sm transition-all placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/30 sm:w-32 sm:py-1.5 sm:pe-3 sm:ps-8 sm:text-xs lg:w-40 xl:w-56 xl:py-2 xl:ps-10 xl:text-sm"
            />
            {searchOpen ? (
              <div className="absolute inset-s-0 top-full z-50 mt-2 w-72 rounded-2xl border border-white/8 bg-[#0d1620] py-2 shadow-[0_18px_64px_rgba(0,0,0,0.4)]">
                {searchResults.length > 0 ? (
                  searchResults.map((result) => (
                    <button
                      key={`${result.type}-${result.id}`}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-start hover:bg-white/6"
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery("");
                        if (result.path) navigate(result.path);
                      }}
                    >
                      <span className="rounded-full bg-cyan-400/10 px-2 py-1 text-[10px] font-semibold tracking-[0.18em] text-cyan-100 uppercase">
                        {result.type}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--app-text)]">
                          {result.name}
                        </p>
                        {result.email ? (
                          <p className="truncate text-xs text-[var(--app-text-muted)]">
                            {result.email}
                          </p>
                        ) : null}
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="px-4 py-4 text-center text-sm text-[var(--app-text-muted)]">
                    {t("common.no_results")}
                  </div>
                )}
              </div>
            ) : null}
          </div>

          <button
            onClick={() => setIsNotificationDrawerOpen(true)}
            aria-label="Open notifications"
            className="relative text-slate-300 transition hover:text-white"
          >
            <Bell className="h-4 w-4 xl:h-5 xl:w-5" />
            <span className="absolute -top-0.5 -inset-e-0.5 h-1.5 w-1.5 rounded-full border-2 border-[#0d1620] bg-amber-300 xl:h-2 xl:w-2" />
          </button>

          <div className="relative" ref={profileDropdownRef}>
            <button
              onClick={() => setProfileDropdownOpen((previous) => !previous)}
              aria-haspopup="true"
              aria-expanded={profileDropdownOpen}
              className="flex items-center gap-2"
            >
              <div
                className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-slate-950 shadow-sm xl:h-9 xl:w-9"
                style={{ backgroundColor: "var(--app-primary)" }}
              >
                {userInitials}
              </div>
              <div className="hidden text-start xl:block">
                <div className="text-sm font-medium text-[var(--app-text)]">
                  {userName}
                </div>
                <div className="text-[11px] tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
                  Provider
                </div>
              </div>
            </button>

            {profileDropdownOpen ? (
              <div className="absolute inset-e-0 top-full z-100 mt-2 w-64 rounded-2xl border border-white/8 bg-[#0d1620] py-2 shadow-[0_18px_64px_rgba(0,0,0,0.4)]">
                <div className="border-b border-white/6 px-4 py-3">
                  <p className="truncate text-sm font-semibold text-[var(--app-text)]">
                    {userName}
                  </p>
                  <p className="truncate text-xs text-[var(--app-text-muted)]">
                    {user.email || ""}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setProfileDropdownOpen(false);
                    navigate("/pv/settings/profile");
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-[var(--app-text)] transition-colors hover:bg-white/6"
                >
                  <Settings className="h-4 w-4 text-slate-400" />
                  Provider Settings
                </button>
                <button
                  onClick={() => {
                    setProfileDropdownOpen(false);
                    clearAuthSession();
                    navigate("/login");
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-rose-200 transition-colors hover:bg-rose-500/10"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );

  const footer = (
    <ActionToolbar
      expanded={showQuickActions}
      onToggle={() => setShowQuickActions((current) => !current)}
      actions={quickActions}
      primaryLabel={activePage}
      onPrimaryAction={() => handlePageChange(activePage)}
    />
  );

  const rail = (
    <RightSidebarRail
      isOpen={desktopSidebarOpen}
      language={i18n.language}
      items={rightRailItems}
      onToggle={() => setDesktopSidebarOpen((current) => !current)}
    />
  );

  return (
    <WorkspaceShell header={header} footer={footer} rail={rail}>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Navigate to="/pv/overview/dashboard" replace />} />
          <Route path="/pv/overview/*" element={<ProviderOverview />} />
          <Route path="/pv/schools/*" element={<ProviderSchools />} />
          <Route path="/pv/clients/*" element={<ProviderClients />} />
          <Route path="/pv/billing/*" element={<ProviderBilling />} />
          <Route path="/pv/growth/*" element={<ProviderGrowth />} />
          <Route path="/pv/analytics/*" element={<ProviderAnalytics />} />
          <Route path="/pv/broadcasts/*" element={<ProviderBroadcasts />} />
          <Route path="/pv/support/*" element={<ProviderSupport />} />
          <Route path="/pv/compliance/*" element={<ProviderCompliance />} />
          <Route path="/pv/marketplace/*" element={<ProviderMarketplace />} />
          <Route path="/pv/settings/*" element={<ProviderSettings />} />
          <Route
            path="*"
            element={
              <div className="p-8 text-center text-[var(--app-text-muted)]">
                Page Not Found
              </div>
            }
          />
        </Routes>
      </Suspense>

      <NotificationDrawer
        isOpen={isNotificationDrawerOpen}
        onClose={() => setIsNotificationDrawerOpen(false)}
      />
    </WorkspaceShell>
  );
}
