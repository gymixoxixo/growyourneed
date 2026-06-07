import {
  BarChart2,
  Bell,
  Brain,
  Clock3,
  CreditCard,
  DollarSign,
  FilePlus,
  FileText,
  Headphones,
  Home,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MessageSquare,
  Search,
  Settings,
  Sparkles,
  Target,
  Upload,
  User,
  Users,
} from "lucide-react";
import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ElementType,
} from "react";
import { useTranslation } from "react-i18next";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";

import NotificationDrawer from "../../components/NotificationDrawer";
import {
  ActionToolbar,
  FooterAppWindowFrame,
  type FooterAppItem,
  matchesFooterAppPath,
  RightSidebarRail,
  SubnavTabs,
  useFooterAppManager,
  WorkspaceShell,
} from "../../components/workspace-shell";
import { logoutAuthSession, useAuthSession } from "../../lib/auth-session";
import {
  findFooterAppConfigByPath,
  getFooterAppTab,
  individualFooterAppConfigList,
  individualFooterAppConfigs,
  isIndividualFooterAppId,
} from "./footer-apps";
import IndividualFooterAppsPanel from "./IndividualFooterAppsPanel";
import IndividualNotificationCenterPanel from "./IndividualNotificationCenterPanel";
import {
  useIndividualNotifications,
  useIndividualSearch,
  normalizeIndividualSearchQuery,
  useRealtimeIndividualNotifications,
  useUpdateAnyIndividualFooterAppPreference,
} from "../../hooks/individual";
import type {
  IndividualFooterAppId,
  IndividualSearchResultItem,
  IndividualSearchResultType,
} from "../../types/individual";

const IndividualHome = lazy(() => import("./Home"));
const IndividualDocuments = lazy(() => import("./Documents"));
const IndividualAssistant = lazy(() => import("./Assistant"));
const IndividualBilling = lazy(() => import("./Billing"));
const IndividualFinance = lazy(() => import("./Finance"));
const IndividualSupport = lazy(() => import("./Support"));
const IndividualAccount = lazy(() => import("./Account"));

function PageLoader() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
    </div>
  );
}

function FooterAppRouteFallback() {
  const { appId } = useParams<{ appId: string }>();
  const resolvedAppId = appId && isIndividualFooterAppId(appId) ? appId : null;
  const fallbackTab = resolvedAppId
    ? individualFooterAppConfigs[resolvedAppId].tabs[0]
    : null;

  return (
    <Navigate
      to={fallbackTab?.route || "/i/home/overview"}
      replace
    />
  );
}

const pageToPathMap: Record<string, string> = {
  Home: "home",
  Documents: "documents",
  "AI Assistant": "assistant",
  Billing: "billing",
  Finance: "finance",
  Support: "support",
  Account: "account",
};

const searchResultTypeLabels: Record<IndividualSearchResultType, string> = {
  document: "Document",
  conversation: "Conversation",
  knowledge: "Knowledge",
  "support-ticket": "Support",
  "finance-client": "Client",
  "finance-invoice": "Invoice",
  "finance-template": "Template",
  "footer-saved-item": "Saved App",
  "help-article": "Help",
  notification: "Notification",
};

const getSearchResultTypeLabel = (type: IndividualSearchResultType) =>
  searchResultTypeLabels[type];

const headerButtonsConfig: Record<
  string,
  { icon: ElementType; label: string; key: string }[]
> = {
  Home: [
    { icon: LayoutDashboard, label: "Overview", key: "overview" },
    { icon: Target, label: "Today", key: "today" },
    { icon: Brain, label: "Insights", key: "insights" },
    { icon: Sparkles, label: "Recommendations", key: "recommendations" },
    { icon: Clock3, label: "Activity", key: "activity" },
    { icon: BarChart2, label: "Timeline", key: "timeline" },
    { icon: Bell, label: "Notifications", key: "notifications" },
  ],
  Documents: [
    { icon: FileText, label: "Library", key: "library" },
    { icon: Upload, label: "Uploads", key: "uploads" },
    { icon: Brain, label: "Knowledge", key: "knowledge" },
  ],
  "AI Assistant": [
    { icon: MessageSquare, label: "Chat", key: "chat" },
    { icon: Brain, label: "Knowledge", key: "knowledge" },
  ],
  Billing: [
    { icon: CreditCard, label: "Plan", key: "plan" },
    { icon: FileText, label: "History", key: "history" },
  ],
  Support: [
    { icon: LifeBuoy, label: "Tickets", key: "tickets" },
    { icon: Headphones, label: "Help", key: "help" },
  ],
  Account: [
    { icon: User, label: "Profile", key: "profile" },
    { icon: Settings, label: "Security", key: "security" },
  ],
  Finance: [
    { icon: Users, label: "Clients", key: "clients" },
    { icon: FileText, label: "Invoices", key: "invoices" },
    { icon: FilePlus, label: "Templates", key: "templates" },
    { icon: Upload, label: "Import", key: "import" },
    { icon: BarChart2, label: "Reports", key: "reports" },
  ],
};

export const individualHeaderButtonsConfig = headerButtonsConfig;

export default function IndividualApp() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuthSession();

  useEffect(() => {
    document.dir = i18n.language === "ar" ? "rtl" : "ltr";
  }, [i18n.language]);

  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [isNotificationDrawerOpen, setIsNotificationDrawerOpen] =
    useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const updateFooterAppPreference = useUpdateAnyIndividualFooterAppPreference();
  const {
    data: searchResults = [],
    isFetching: searchFetching,
    isError: searchError,
  } = useIndividualSearch(debouncedSearchQuery);
  const { data: shellNotifications = [] } = useIndividualNotifications();

  useRealtimeIndividualNotifications();

  const profileDropdownRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activePage = useMemo(() => {
    const segment = location.pathname.split("/").filter(Boolean)[1];
    return (
      Object.entries(pageToPathMap).find(([, path]) => path === segment)?.[0] ||
      "Home"
    );
  }, [location.pathname]);

  const activeSubPage = useMemo(() => {
    const parts = location.pathname.split("/").filter(Boolean);
    if (parts.length > 2) {
      return (
        headerButtonsConfig[activePage]?.find((item) => item.key === parts[2])
          ?.key ||
        headerButtonsConfig[activePage]?.[0]?.key ||
        "overview"
      );
    }
    return headerButtonsConfig[activePage]?.[0]?.key || "overview";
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
      if (
        searchRef.current &&
        !searchRef.current.contains(event.target as Node)
      ) {
        setSearchOpen(false);
      }
    };

    if (profileDropdownOpen || searchOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [profileDropdownOpen, searchOpen]);

  const userName = user.name || user.email || "Individual User";
  const userInitials = userName
    .split(" ")
    .map((word) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
  const normalizedSearchQuery = normalizeIndividualSearchQuery(searchQuery);
  const searchPending =
    normalizedSearchQuery.length >= 2 &&
    normalizedSearchQuery !== debouncedSearchQuery;
  const searchLoading = searchPending || searchFetching;
  const unreadNotificationCount = shellNotifications.filter(
    (notification) => !notification.read,
  ).length;
  const notificationButtonLabel =
    unreadNotificationCount > 0
      ? t("individual.notifications.openWithUnread", {
          defaultValue: `Open notifications (${unreadNotificationCount} unread)`,
          count: unreadNotificationCount,
        })
      : t("individual.notifications.open", {
          defaultValue: "Open notifications",
        });

  const handlePageChange = (pageLabel: string) => {
    const pagePath = pageToPathMap[pageLabel];
    const firstKey = headerButtonsConfig[pageLabel]?.[0]?.key || "";
    navigate(`/i/${pagePath}/${firstKey}`);
  };

  const handleSubPageChange = (key: string) => {
    navigate(`/i/${pageToPathMap[activePage]}/${key}`);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);

    const normalizedQuery = normalizeIndividualSearchQuery(value);

    if (normalizedQuery.length < 2) {
      setDebouncedSearchQuery("");
      setSearchOpen(false);
      return;
    }

    setSearchOpen(true);
    searchTimerRef.current = setTimeout(() => {
      setDebouncedSearchQuery(normalizedQuery);
    }, 250);
  };

  const handleSearchResultSelect = (result: IndividualSearchResultItem) => {
    setSearchOpen(false);
    setSearchQuery("");
    setDebouncedSearchQuery("");
    navigate(result.path);
  };

  const rightRailItems = [
    { icon: Home, label: "Home", color: "text-sky-400" },
    { icon: FileText, label: "Documents", color: "text-indigo-400" },
    {
      icon: Brain,
      label: "AI Assistant",
      color: "text-cyan-400",
      accent: true,
    },
    { icon: CreditCard, label: "Billing", color: "text-amber-400" },
    { icon: DollarSign, label: "Finance", color: "text-amber-500" },
    { icon: LifeBuoy, label: "Support", color: "text-emerald-400" },
    { icon: User, label: "Account", color: "text-rose-400" },
  ].map((item) => ({
    ...item,
    active: !location.pathname.startsWith("/i/apps/") && activePage === item.label,
    onClick: () => handlePageChange(item.label),
  }));

  const footerApps = useMemo<FooterAppItem[]>(
    () =>
      individualFooterAppConfigList.map((app) => ({
        id: app.id,
        icon: app.icon,
        label: app.title,
        eyebrow: app.eyebrow,
        route: app.tabs[0]?.route,
        matchPrefixes: [app.routeBase],
      })),
    [],
  );

  const footerDock = useFooterAppManager({
    items: footerApps,
    pathname: location.pathname,
    navigate,
    defaultBasePath: "/i/home/overview",
  });

  const matchedFooterAppConfig = useMemo(
    () => findFooterAppConfigByPath(location.pathname),
    [location.pathname],
  );
  const requestedFooterAppTabId = useMemo(() => {
    const segment = location.pathname.split("/").filter(Boolean)[3];
    return segment || null;
  }, [location.pathname]);

  const activeFooterAppConfig =
    matchedFooterAppConfig ||
    (footerDock.activeItemId &&
    isIndividualFooterAppId(footerDock.activeItemId)
      ? individualFooterAppConfigs[footerDock.activeItemId]
      : null);

  const activeFooterAppId = activeFooterAppConfig?.id ?? null;

  const activeFooterAppTab = useMemo(() => {
    if (!activeFooterAppId) {
      return null;
    }

    const segment = location.pathname.split("/").filter(Boolean)[3];
    return getFooterAppTab(activeFooterAppId, segment);
  }, [activeFooterAppId, location.pathname]);

  useEffect(() => {
    if (!matchedFooterAppConfig) {
      return;
    }

    const hasRequestedTab =
      requestedFooterAppTabId &&
      matchedFooterAppConfig.tabs.some(
        (tab) => tab.id === requestedFooterAppTabId,
      );

    if (hasRequestedTab) {
      return;
    }

    const fallbackTab = matchedFooterAppConfig.tabs[0] ?? null;

    navigate(fallbackTab?.route || "/i/home/overview", { replace: true });
  }, [
    matchedFooterAppConfig,
    navigate,
    requestedFooterAppTabId,
  ]);

  const handleFooterAppTabChange = (
    appId: IndividualFooterAppId,
    tabId: string,
  ) => {
    const app = individualFooterAppConfigs[appId];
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
    : headerButtonsConfig[activePage] || [];

  const headerLeft = activeFooterAppConfig && activeFooterAppId ? (
    <div className="flex min-w-0 items-center gap-3">
      <button
        type="button"
        onClick={() =>
          navigate(
            activeFooterAppTab?.route || activeFooterAppConfig.tabs[0]?.route || "/i/home/overview",
          )
        }
        className="btn-magnetic flex shrink-0 items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-xs font-black uppercase tracking-[0.16em] text-white shadow-sm md:rounded-2xl md:px-4 md:text-sm"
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
    <SubnavTabs
      items={headerSubnavItems}
      activeKey={activeSubPage}
      onSelect={handleSubPageChange}
    />
  );

  const header = (
    <header className="relative z-20 shrink-0 px-2 pt-2 pb-2 md:px-1 md:pt-1 md:pb-4">
      <div
        className="glass-header flex flex-row items-center justify-between gap-2 rounded-2xl p-2 md:rounded-3xl md:p-3 md:gap-4"
        style={{ color: "var(--app-header-text, #1e73eb)" }}
      >
        {headerLeft}

        <div className="flex shrink-0 items-center gap-2 sm:gap-3 xl:gap-4">
          <div className="relative" ref={searchRef}>
            <Search className="absolute inset-s-2 top-1/2 h-3 w-3 -translate-y-1/2 text-gray-400 sm:inset-s-3 sm:h-3.5 sm:w-3.5 xl:h-4 xl:w-4" />
            <input
              type="text"
              placeholder={t("common.search")}
              aria-label="Search"
              value={searchQuery}
              onChange={(event) => handleSearchChange(event.target.value)}
              className="w-20 rounded-full border border-gray-200 bg-white py-1 pe-2 ps-6 text-[10px] shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500 sm:w-28 sm:py-1.5 sm:pe-3 sm:ps-8 sm:text-xs lg:w-36 xl:w-56 xl:py-2 xl:ps-10 xl:text-sm"
            />
            {searchOpen ? (
              <div className="absolute inset-s-0 top-full z-50 mt-1 w-72 rounded-xl border border-gray-100 bg-white py-1 shadow-lg">
                {searchLoading ? (
                  <div className="px-4 py-4 text-center text-sm text-gray-500">
                    {t("common.searching", "Searching workspace...")}
                  </div>
                ) : searchError ? (
                  <div className="px-4 py-4 text-center text-sm text-rose-600">
                    {t(
                      "common.search_unavailable",
                      "Search is unavailable. Try again.",
                    )}
                  </div>
                ) : searchResults.length > 0 ? (
                  searchResults.map((result) => (
                    <button
                      key={`${result.type}-${result.id}`}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-start hover:bg-gray-50"
                      onClick={() => handleSearchResultSelect(result)}
                    >
                      <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-indigo-600">
                        {getSearchResultTypeLabel(result.type)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-gray-900">
                          {result.name}
                        </p>
                        {result.email || result.description ? (
                          <p className="truncate text-xs text-gray-500">
                            {result.email || result.description}
                          </p>
                        ) : null}
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="px-4 py-4 text-center text-sm text-gray-500">
                    {t("common.no_results")}
                  </div>
                )}
              </div>
            ) : null}
          </div>

          <button
            onClick={() => setIsNotificationDrawerOpen(true)}
            aria-label={notificationButtonLabel}
            className="relative text-gray-500 transition hover:text-gray-700"
          >
            <Bell className="h-4 w-4 xl:h-5 xl:w-5" />
            {unreadNotificationCount > 0 ? (
              <span className="absolute -top-0.5 -inset-e-0.5 h-1.5 w-1.5 rounded-full border-2 border-[#F4F5F7] bg-red-500 xl:h-2 xl:w-2">
                <span className="sr-only">{notificationButtonLabel}</span>
              </span>
            ) : null}
          </button>

          <div className="relative" ref={profileDropdownRef}>
            <button
              onClick={() => setProfileDropdownOpen((previous) => !previous)}
              aria-haspopup="true"
              aria-expanded={profileDropdownOpen}
              className="flex items-center gap-2"
            >
              <div
                className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm xl:h-8 xl:w-8 xl:text-sm"
                style={{ backgroundColor: "var(--app-primary, #4F46E5)" }}
              >
                {userInitials}
              </div>
              <span className="hidden text-xs font-medium text-gray-700 xl:block xl:text-sm">
                {userName}
              </span>
            </button>

            {profileDropdownOpen ? (
              <div className="absolute inset-e-0 top-full z-100 mt-2 w-56 rounded-xl border border-gray-100 bg-white py-1 shadow-lg">
                <div className="border-b border-gray-100 px-4 py-3">
                  <p className="truncate text-sm font-semibold text-gray-900">
                    {userName}
                  </p>
                  <p className="truncate text-xs text-gray-500">
                    {user.email || ""}
                  </p>
                  <span className="mt-1 inline-block rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium capitalize text-indigo-600">
                    {user.role || "individual"}
                  </span>
                </div>
                <button
                  onClick={() => {
                    setProfileDropdownOpen(false);
                    navigate("/i/account/profile");
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-gray-700 transition-colors hover:bg-gray-50"
                >
                  <User className="h-4 w-4 text-gray-400" />
                  Profile
                </button>
                <button
                  onClick={() => {
                    setProfileDropdownOpen(false);
                    navigate("/i/account/security");
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-gray-700 transition-colors hover:bg-gray-50"
                >
                  <Settings className="h-4 w-4 text-gray-400" />
                  Security
                </button>
                <div className="my-1 border-t border-gray-100" />
                <button
                  onClick={() => {
                    setProfileDropdownOpen(false);
                    void logoutAuthSession().finally(() => navigate("/login"));
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-red-600 transition-colors hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" />
                  {t("nav.logout")}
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
      primaryLabel={activeFooterAppConfig?.title || activePage}
      onPrimaryAction={() =>
        activeFooterAppId
          ? navigate(
              activeFooterAppTab?.route ||
                activeFooterAppConfig?.tabs[0]?.route ||
                "/i/home/overview",
            )
          : handlePageChange(activePage)
      }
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

  const routeContent = (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<Navigate to="/i/home/overview" replace />} />
        <Route path="/i/home/*" element={<IndividualHome />} />
        <Route path="/i/documents/*" element={<IndividualDocuments />} />
        <Route path="/i/assistant/*" element={<IndividualAssistant />} />
        <Route path="/i/billing/*" element={<IndividualBilling />} />
        <Route path="/i/finance/*" element={<IndividualFinance />} />
        <Route path="/i/support/*" element={<IndividualSupport />} />
        <Route path="/i/account/*" element={<IndividualAccount />} />
        <Route path="/i/apps/:appId" element={<FooterAppRouteFallback />} />
        <Route path="/i/apps/:appId/:tabId" element={<FooterAppRouteFallback />} />
        <Route
          path="*"
          element={
            <div className="p-8 text-center text-slate-500">Page Not Found</div>
          }
        />
      </Routes>
    </Suspense>
  );

  const pathMatchedWindowItem = footerApps.find((item) =>
    matchesFooterAppPath(location.pathname, item),
  );

  const activeWindowItem =
    footerDock.activeItem &&
    (footerDock.activeItem.render ||
      (footerDock.activeItem.route &&
        matchesFooterAppPath(location.pathname, footerDock.activeItem)))
      ? footerDock.activeItem
      : pathMatchedWindowItem || null;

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
        <IndividualFooterAppsPanel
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
    <WorkspaceShell header={header} footer={footer} rail={rail}>
      {shellContent}

      <NotificationDrawer
        isOpen={isNotificationDrawerOpen}
        onClose={() => setIsNotificationDrawerOpen(false)}
      >
        <IndividualNotificationCenterPanel
          variant="drawer"
          onClose={() => setIsNotificationDrawerOpen(false)}
        />
      </NotificationDrawer>
    </WorkspaceShell>
  );
}
