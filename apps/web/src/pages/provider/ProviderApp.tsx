import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BarChart2,
  Bell,
  Bot,
  Building2,
  Cpu,
  CreditCard,
  Globe2,
  LifeBuoy,
  Loader2,
  LogOut,
  Megaphone,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserRound,
  Users,
} from "lucide-react";
import { type ElementType, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";

import NotificationDrawer from "../../components/NotificationDrawer";
import NotificationUnavailablePanel from "../../components/NotificationUnavailablePanel";
import {
  ActionToolbar,
  FooterAppWindowFrame,
  matchesFooterAppPath,
  RightSidebarRail,
  SubnavTabs,
  useFooterAppManager,
  WorkspaceShell,
} from "../../components/workspace-shell";
import FooterAppsPanel from "../../footer-apps/FooterAppsPanel";
import {
  createFooterAppPlatform,
  FooterAppRouteFallback,
  resolveActiveFooterAppConfig,
  resolveActiveFooterAppTab,
} from "../../footer-apps/platform";
import { useUpdateAnyFooterAppPreference } from "../../hooks/footer-apps/useFooterApps";
import { logoutAuthSession, useAuthSession } from "../../lib/auth-session";
import type { SearchResultItem } from "../../types";
import type { FooterAppId } from "../../types/footer-apps";
import { getProviderSettingsOverview, providerSettingsOverviewQueryKey } from "./api";
import { PageLoader, PROVIDER_THEME_PRESET } from "./ui";
import { useProviderSearch } from "./useProviderSearch";

const PROVIDER_ADMIN_CHROME = {
  headerBg: "rgba(255, 255, 255, 0.55)",
  sidebarBg: "rgba(255, 255, 255, 0.5)",
  sidebarAccent: "rgba(22, 45, 74, 0.85)",
  glassBorder: "rgba(255, 255, 255, 0.6)",
  glassShadow: "0 8px 32px 0 rgba(31, 38, 135, 0.05)",
  subnavBg: "#1e3a5f",
  subnavText: "#ffffff",
  footerBg: "#ffffff",
  footerText: "#6b7280",
} as const;

const sanitizeProviderThemeColor = (value: string | undefined, fallback: string) => {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
};

const toProviderThemeGlow = (hex: string) => {
  const normalized = hex.trim();
  const compactHex = normalized.startsWith("#") ? normalized.slice(1) : normalized;
  const expanded =
    compactHex.length === 3
      ? compactHex
          .split("")
          .map((segment) => `${segment}${segment}`)
          .join("")
      : compactHex;

  if (!/^[0-9a-fA-F]{6}$/.test(expanded)) {
    return PROVIDER_THEME_PRESET.primaryGlow;
  }

  const red = Number.parseInt(expanded.slice(0, 2), 16);
  const green = Number.parseInt(expanded.slice(2, 4), 16);
  const blue = Number.parseInt(expanded.slice(4, 6), 16);

  return `rgba(${red}, ${green}, ${blue}, 0.22)`;
};

const resolveProviderTheme = (theme: Partial<typeof PROVIDER_THEME_PRESET> | undefined) => {
  const primary = sanitizeProviderThemeColor(theme?.primary, PROVIDER_THEME_PRESET.primary);
  const pageBg = sanitizeProviderThemeColor(theme?.pageBg, PROVIDER_THEME_PRESET.pageBg);
  const accent = sanitizeProviderThemeColor(theme?.accent, PROVIDER_THEME_PRESET.accent);
  const chrome = sanitizeProviderThemeColor(theme?.chrome, PROVIDER_THEME_PRESET.chrome);

  return {
    ...PROVIDER_THEME_PRESET,
    primary,
    primaryGlow: sanitizeProviderThemeColor(theme?.primaryGlow, toProviderThemeGlow(primary)),
    pageBg,
    accent,
    chrome,
    ...PROVIDER_ADMIN_CHROME,
  };
};

const ProviderOverview = lazy(() => import("./Overview"));
const ProviderSchools = lazy(() => import("./Schools"));
const ProviderClients = lazy(() => import("./Clients"));
const ProviderBilling = lazy(() => import("./Billing"));
const ProviderGrowth = lazy(() => import("./Growth"));
const ProviderAnalytics = lazy(() => import("./Analytics"));
const ProviderBroadcasts = lazy(() => import("./Broadcasts"));
const ProviderSupport = lazy(() => import("./Support"));
const ProviderCompliance = lazy(() => import("./Compliance"));
const ProviderJarvis = lazy(() => import("./Jarvis"));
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
  Jarvis: "jarvis",
  Marketplace: "marketplace",
  Settings: "settings",
};

const headerButtonsConfig: Record<string, { icon: ElementType; label: string; key: string }[]> = {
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
    { icon: Receipt, label: "Reconciliation", key: "reconciliation" },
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
  Jarvis: [
    { icon: Bot, label: "Chat", key: "chat" },
    { icon: Cpu, label: "Readiness", key: "readiness" },
  ],
  Marketplace: [
    { icon: Globe2, label: "Modules", key: "modules" },
    { icon: Sparkles, label: "Showcase", key: "featured" },
  ],
  Settings: [
    { icon: Settings, label: "Profile", key: "profile" },
    { icon: Sparkles, label: "Theme", key: "theme" },
    { icon: ShieldCheck, label: "Integrations", key: "integrations" },
  ],
};

export const providerHeaderButtonsConfig = headerButtonsConfig;

export default function ProviderApp() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuthSession();

  const { data: settings } = useQuery({
    queryKey: providerSettingsOverviewQueryKey,
    queryFn: getProviderSettingsOverview,
    staleTime: 1000 * 60 * 10,
  });

  useEffect(() => {
    document.dir = i18n.language === "ar" ? "rtl" : "ltr";
  }, [i18n.language]);

  const theme = useMemo(() => resolveProviderTheme(settings?.theme), [settings?.theme]);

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
    for (const [key, value] of entries) {
      root.style.setProperty(key, value);
    }

    return () => {
      for (const [key, value] of previous) {
        if (value) {
          root.style.setProperty(key, value);
        } else {
          root.style.removeProperty(key);
        }
      }
    };
  }, [theme]);

  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [isNotificationDrawerOpen, setIsNotificationDrawerOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const updateFooterAppPreference = useUpdateAnyFooterAppPreference("provider");

  const profileDropdownRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const providerSearch = useProviderSearch(debouncedSearchQuery);
  const searchResults = providerSearch.data ?? [];
  const showSearchLoading = providerSearch.isFetching && debouncedSearchQuery.length >= 2;
  const showSearchError = providerSearch.isError && debouncedSearchQuery.length >= 2;
  const notificationsUnavailableTitle = t("provider.notifications.unavailableTitle", {
    defaultValue: "Provider notifications unavailable",
  });
  const notificationsUnavailableDescription = t("provider.notifications.unavailableDescription", {
    defaultValue:
      "Provider owner notifications are not backed by the current notifications API. School-scoped notifications remain available inside school workspaces.",
  });
  const notificationButtonLabel = t("provider.notifications.openUnavailable", {
    defaultValue: "Open provider notification status",
  });

  const activePage = useMemo(() => {
    const segment = location.pathname.split("/").filter(Boolean)[1];
    return Object.entries(pageToPathMap).find(([, path]) => path === segment)?.[0] || "Overview";
  }, [location.pathname]);

  const activeSubPage = useMemo(() => {
    const parts = location.pathname.split("/").filter(Boolean);
    if (parts.length > 2) {
      return (
        headerButtonsConfig[activePage]?.find((item) => item.key === parts[2])?.key ||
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

    const normalizedValue = value.trim();

    if (normalizedValue.length < 2) {
      setDebouncedSearchQuery("");
      setSearchOpen(false);
      return;
    }

    searchTimerRef.current = setTimeout(() => {
      setDebouncedSearchQuery(normalizedValue);
      setSearchOpen(true);
    }, 250);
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

  const userName = user.name || user.email || t("provider.app.operatorFallback");
  const userInitials = userName
    .split(" ")
    .map((word) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const pageLabels = useMemo(
    () => ({
      Overview: t("provider.app.pageLabels.Overview"),
      Schools: t("provider.app.pageLabels.Schools"),
      Clients: t("provider.app.pageLabels.Clients"),
      Billing: t("provider.app.pageLabels.Billing"),
      Growth: t("provider.app.pageLabels.Growth"),
      Analytics: t("provider.app.pageLabels.Analytics"),
      Broadcasts: t("provider.app.pageLabels.Broadcasts"),
      Support: t("provider.app.pageLabels.Support"),
      Compliance: t("provider.app.pageLabels.Compliance"),
      Jarvis: t("provider.app.pageLabels.Jarvis"),
      Marketplace: t("provider.app.pageLabels.Marketplace"),
      Settings: t("provider.app.pageLabels.Settings"),
    }),
    [t],
  );

  const handlePageChange = (pageLabel: string) => {
    const pagePath = pageToPathMap[pageLabel];
    const firstKey = headerButtonsConfig[pageLabel]?.[0]?.key || "";
    navigate(`/pv/${pagePath}/${firstKey}`);
  };

  const handleSubPageChange = (key: string) => {
    navigate(`/pv/${pageToPathMap[activePage]}/${key}`);
  };

  const { appConfigs, footerApps } = useMemo(() => createFooterAppPlatform("provider"), []);

  const rightRailItems = [
    { icon: Sparkles, label: "Overview", color: "text-cyan-600" },
    { icon: Building2, label: "Schools", color: "text-amber-500" },
    { icon: Users, label: "Clients", color: "text-sky-600" },
    { icon: CreditCard, label: "Billing", color: "text-emerald-600" },
    { icon: TrendingUp, label: "Growth", color: "text-teal-600" },
    { icon: BarChart2, label: "Analytics", color: "text-indigo-600" },
    {
      icon: Megaphone,
      label: "Broadcasts",
      color: "text-rose-500",
      accent: true,
    },
    { icon: LifeBuoy, label: "Support", color: "text-orange-500" },
    { icon: ShieldCheck, label: "Compliance", color: "text-lime-600" },
    { icon: Bot, label: "Jarvis", color: "text-cyan-600", accent: true },
    { icon: Globe2, label: "Marketplace", color: "text-slate-500" },
    { icon: Settings, label: "Settings", color: "text-zinc-500" },
  ].map((item) => ({
    ...item,
    active: !location.pathname.startsWith("/pv/apps/") && activePage === item.label,
    onClick: () => handlePageChange(item.label),
  }));

  const footerDock = useFooterAppManager({
    items: footerApps,
    pathname: location.pathname,
    navigate,
    defaultBasePath: "/pv/overview/dashboard",
  });

  const activeFooterAppConfig = useMemo(
    () => resolveActiveFooterAppConfig(location.pathname, footerDock.activeItemId, appConfigs),
    [appConfigs, footerDock.activeItemId, location.pathname],
  );

  const activeFooterAppId = activeFooterAppConfig?.id ?? null;

  const activeFooterAppTab = useMemo(
    () => resolveActiveFooterAppTab(location.pathname, activeFooterAppId, appConfigs),
    [activeFooterAppId, appConfigs, location.pathname],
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

  const headerSubnavItems = activeFooterAppConfig
    ? activeFooterAppConfig.tabs.map((tab) => ({
        key: tab.id,
        label: tab.label,
        icon: tab.icon,
      }))
    : (headerButtonsConfig[activePage] || []).map((item) => ({
        ...item,
        label: t(`provider.app.subnav.${activePage}.${item.key}`, {
          defaultValue: item.label,
        }),
      }));

  const headerLeft =
    activeFooterAppConfig && activeFooterAppId ? (
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={() =>
            navigate(
              activeFooterAppTab?.route ||
                activeFooterAppConfig.tabs[0]?.route ||
                "/pv/overview/dashboard",
            )
          }
          className="btn-magnetic flex shrink-0 items-center gap-2 rounded-xl border border-slate-200/80 bg-linear-to-b from-white via-slate-50 to-slate-100 px-3 py-2 text-xs font-black tracking-[0.16em] text-slate-900 uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_10px_24px_rgba(15,23,42,0.08)] md:rounded-2xl md:px-4 md:text-sm"
        >
          <activeFooterAppConfig.icon className="h-7 w-7 shrink-0" />
          <span>{activeFooterAppConfig.title}</span>
        </button>
        <SubnavTabs
          items={headerSubnavItems}
          activeKey={activeFooterAppTab?.id || activeFooterAppConfig.tabs[0]?.id || ""}
          onSelect={(key) => handleFooterAppTabChange(activeFooterAppId, key)}
        />
      </div>
    ) : (
      <div className="flex items-center gap-3">
        <SubnavTabs
          items={headerSubnavItems}
          activeKey={activeSubPage}
          onSelect={handleSubPageChange}
        />
        <div className="hidden rounded-full border border-slate-200/80 bg-linear-to-b from-white to-slate-100 px-3 py-1 text-[10px] font-semibold tracking-[0.22em] text-[var(--app-text-muted)] uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_6px_18px_rgba(15,23,42,0.06)] lg:inline-flex">
          {t("provider.app.operatingPlane")}
        </div>
      </div>
    );

  const header = (
    <header className="relative z-20 shrink-0 px-2 pt-2 pb-2 md:px-1 md:pt-1 md:pb-4">
      <div
        className="glass-header flex flex-row items-center justify-between gap-3 rounded-[2rem] border border-white/90 p-2 md:p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_18px_44px_rgba(15,23,42,0.08)]"
        style={{ color: "var(--app-text)" }}
      >
        {headerLeft}

        <div className="flex shrink-0 items-center gap-2 sm:gap-3 xl:gap-4">
          <div className="relative" ref={searchRef}>
            <Search className="absolute inset-s-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400 sm:inset-s-3 sm:h-3.5 sm:w-3.5 xl:h-4 xl:w-4" />
            <input
              type="text"
              placeholder={t("common.search")}
              aria-label={t("provider.common.search")}
              value={searchQuery}
              onChange={(event) => handleSearchChange(event.target.value)}
              className="w-24 rounded-full border border-slate-200/80 bg-linear-to-b from-white to-slate-100 py-1 pe-2 ps-6 text-[10px] text-[var(--app-text)] shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_10px_22px_rgba(15,23,42,0.06)] transition-all placeholder:text-slate-500 focus:ring-2 focus:ring-cyan-400/25 focus:outline-none sm:w-32 sm:py-1.5 sm:pe-3 sm:ps-8 sm:text-xs lg:w-40 xl:w-56 xl:py-2 xl:ps-10 xl:text-sm"
            />
            {searchOpen ? (
              <div className="absolute inset-s-0 top-full z-50 mt-2 w-72 rounded-2xl border border-slate-200/80 bg-white/98 py-2 shadow-[0_20px_60px_rgba(15,23,42,0.14)] backdrop-blur-xl">
                {showSearchLoading ? (
                  <div className="flex items-center gap-3 px-4 py-4 text-sm text-[var(--app-text-muted)]">
                    <Loader2 className="h-4 w-4 animate-spin text-cyan-600" />
                    {t("common.loading", "Loading...")}
                  </div>
                ) : showSearchError ? (
                  <div className="space-y-3 px-4 py-4 text-sm text-[var(--app-text-muted)]">
                    <p>{t("common.error_loading", "Failed to load data")}</p>
                    <button
                      type="button"
                      onClick={() => {
                        providerSearch.refetch().catch(() => undefined);
                      }}
                      className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      {t("common.retry", "Retry")}
                    </button>
                  </div>
                ) : searchResults.length > 0 ? (
                  searchResults.map((result) => {
                    const resultPath = result.path;

                    return (
                      <button
                        key={`${result.type}-${result.id}`}
                        type="button"
                        disabled={!resultPath}
                        className={`flex w-full items-center gap-3 px-4 py-2.5 text-start transition-colors ${
                          resultPath ? "hover:bg-slate-50" : "cursor-not-allowed opacity-60"
                        }`}
                        onClick={() => handleSearchResultSelect(result)}
                      >
                        <span className="rounded-full bg-cyan-500/10 px-2 py-1 text-[10px] font-semibold tracking-[0.18em] text-cyan-700 uppercase">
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
                    );
                  })
                ) : (
                  <div className="px-4 py-4 text-center text-sm text-[var(--app-text-muted)]">
                    {t("common.no_results")}
                  </div>
                )}
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => setIsNotificationDrawerOpen(true)}
            aria-label={notificationButtonLabel}
            className="relative rounded-full border border-slate-200/80 bg-linear-to-b from-white to-slate-100 p-2 text-slate-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_8px_20px_rgba(15,23,42,0.06)] transition hover:text-slate-900"
          >
            <Bell className="h-4 w-4 xl:h-5 xl:w-5" />
          </button>

          <div className="relative" ref={profileDropdownRef}>
            <button
              type="button"
              onClick={() => setProfileDropdownOpen((previous) => !previous)}
              aria-haspopup="true"
              aria-expanded={profileDropdownOpen}
              className="flex items-center gap-2 rounded-full border border-slate-200/80 bg-linear-to-b from-white to-slate-100 px-2 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_10px_24px_rgba(15,23,42,0.06)]"
            >
              <div
                className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm xl:h-9 xl:w-9"
                style={{ backgroundColor: "var(--app-primary)" }}
              >
                {userInitials}
              </div>
              <div className="hidden text-start xl:block">
                <div className="text-sm font-medium text-[var(--app-text)]">{userName}</div>
                <div className="text-[11px] tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
                  {t("provider.app.roleLabel")}
                </div>
              </div>
            </button>

            {profileDropdownOpen ? (
              <div className="absolute inset-e-0 top-full z-100 mt-2 w-64 rounded-2xl border border-slate-200/80 bg-white/98 py-2 shadow-[0_20px_60px_rgba(15,23,42,0.14)] backdrop-blur-xl">
                <div className="border-b border-slate-200/80 px-4 py-3">
                  <p className="truncate text-sm font-semibold text-[var(--app-text)]">
                    {userName}
                  </p>
                  <p className="truncate text-xs text-[var(--app-text-muted)]">
                    {user.email || ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setProfileDropdownOpen(false);
                    navigate("/pv/settings/profile");
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-[var(--app-text)] transition-colors hover:bg-slate-50"
                >
                  <Settings className="h-4 w-4 text-slate-400" />
                  {t("provider.app.providerSettings")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileDropdownOpen(false);
                    logoutAuthSession()
                      .finally(() => navigate("/login"))
                      .catch(() => undefined);
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-rose-600 transition-colors hover:bg-rose-50"
                >
                  <LogOut className="h-4 w-4" />
                  {t("provider.app.signOut")}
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
      expanded={footerDock.expanded}
      onToggle={footerDock.toggleExpanded}
      actions={footerApps}
      minimizedActions={footerDock.minimizedItems}
      activeActionId={footerDock.activeItemId}
      onActionSelect={footerDock.openApp}
      onActionClose={footerDock.closeApp}
      primaryLabel={
        activeFooterAppConfig?.title ||
        pageLabels[activePage as keyof typeof pageLabels] ||
        activePage
      }
      onPrimaryAction={() =>
        activeFooterAppId
          ? navigate(
              activeFooterAppTab?.route ||
                activeFooterAppConfig?.tabs[0]?.route ||
                "/pv/overview/dashboard",
            )
          : handlePageChange(activePage)
      }
    />
  );

  const rail = (
    <RightSidebarRail
      isOpen={desktopSidebarOpen}
      language={i18n.language}
      items={rightRailItems.map((item) => ({
        ...item,
        label: pageLabels[item.label as keyof typeof pageLabels] || item.label,
      }))}
      onToggle={() => setDesktopSidebarOpen((current) => !current)}
    />
  );

  const routeContent = (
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
        <Route path="/pv/jarvis/*" element={<ProviderJarvis />} />
        <Route path="/pv/marketplace/*" element={<ProviderMarketplace />} />
        <Route path="/pv/settings/*" element={<ProviderSettings />} />
        <Route
          path="/pv/apps/:appId"
          element={
            <FooterAppRouteFallback appConfigs={appConfigs} defaultRoute="/pv/overview/dashboard" />
          }
        />
        <Route path="/pv/apps/:appId/:tabId" element={<div className="flex h-full w-full" />} />
        <Route
          path="*"
          element={
            <div className="p-8 text-center text-[var(--app-text-muted)]">
              {t("provider.app.notFound")}
            </div>
          }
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
      : footerApps.find((item) => matchesFooterAppPath(location.pathname, item)) || null;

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
    <WorkspaceShell className="provider-shell" header={header} footer={footer} rail={rail}>
      {shellContent}

      <NotificationDrawer
        isOpen={isNotificationDrawerOpen}
        onClose={() => setIsNotificationDrawerOpen(false)}
      >
        <NotificationUnavailablePanel
          title={notificationsUnavailableTitle}
          description={notificationsUnavailableDescription}
          onClose={() => setIsNotificationDrawerOpen(false)}
        />
      </NotificationDrawer>
    </WorkspaceShell>
  );
}
