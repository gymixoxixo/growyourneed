import {
  Bell,
  Brain,
  CreditCard,
  FileText,
  Headphones,
  Home,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MessageSquare,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Upload,
  User,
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

const IndividualHome = lazy(() => import("./Home"));
const IndividualDocuments = lazy(() => import("./Documents"));
const IndividualAssistant = lazy(() => import("./Assistant"));
const IndividualBilling = lazy(() => import("./Billing"));
const IndividualSupport = lazy(() => import("./Support"));
const IndividualAccount = lazy(() => import("./Account"));

function PageLoader() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
    </div>
  );
}

const pageToPathMap: Record<string, string> = {
  Home: "home",
  Documents: "documents",
  "AI Assistant": "assistant",
  Billing: "billing",
  Support: "support",
  Account: "account",
};

const headerButtonsConfig: Record<
  string,
  { icon: ElementType; label: string; key: string }[]
> = {
  Home: [
    { icon: LayoutDashboard, label: "Overview", key: "overview" },
    { icon: Sparkles, label: "Activity", key: "activity" },
    { icon: Bell, label: "Notifications", key: "notifications" },
  ],
  Documents: [
    { icon: FileText, label: "Library", key: "library" },
    { icon: Upload, label: "Uploads", key: "uploads" },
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
};

export default function IndividualApp() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuthSession();

  useEffect(() => {
    document.dir = i18n.language === "ar" ? "rtl" : "ltr";
  }, [i18n.language]);

  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [showBottomIcons, setShowBottomIcons] = useState(false);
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
      "Home"
    );
  }, [location.pathname]);

  const activeSubPage = useMemo(() => {
    const parts = location.pathname.split("/").filter(Boolean);
    if (parts.length > 2) {
      return (
        headerButtonsConfig[activePage]?.find((item) => item.key === parts[2])
          ?.key || headerButtonsConfig[activePage]?.[0]?.key || "overview"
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
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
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
    { icon: LifeBuoy, label: "Support", color: "text-emerald-400" },
    { icon: User, label: "Account", color: "text-rose-400" },
  ].map((item) => ({
    ...item,
    active: activePage === item.label,
    onClick: () => handlePageChange(item.label),
  }));

  const quickActions = [
    { icon: Upload, label: "Uploads", onClick: () => navigate("/i/documents/uploads") },
    { icon: Brain, label: "AI", onClick: () => navigate("/i/assistant/chat") },
    {
      icon: Bell,
      label: "Alerts",
      onClick: () => navigate("/i/home/notifications"),
    },
    {
      icon: LifeBuoy,
      label: "Support",
      onClick: () => navigate("/i/support/tickets"),
    },
    {
      icon: ShieldCheck,
      label: "Security",
      onClick: () => navigate("/i/account/security"),
    },
    {
      icon: CreditCard,
      label: "Billing",
      onClick: () => navigate("/i/billing/plan"),
    },
  ];

  const header = (
    <header className="relative z-20 shrink-0 px-2 pt-2 pb-2 md:px-1 md:pt-1 md:pb-4">
      <div
        className="glass-header flex flex-row items-center justify-between gap-2 rounded-2xl p-2 md:rounded-3xl md:p-3 md:gap-4"
        style={{ color: "var(--app-header-text, #1e73eb)" }}
      >
        <SubnavTabs
          items={headerButtonsConfig[activePage] || []}
          activeKey={activeSubPage}
          onSelect={handleSubPageChange}
        />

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
                {searchResults.length > 0 ? (
                  searchResults.map((result) => (
                    <button
                      key={`${result.type}-${result.id}`}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-start hover:bg-gray-50"
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery("");
                        if (result.path) navigate(result.path);
                      }}
                    >
                      <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-indigo-600">
                        {result.type}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-gray-900">
                          {result.name}
                        </p>
                        {result.email ? (
                          <p className="truncate text-xs text-gray-500">
                            {result.email}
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
            aria-label="Open notifications"
            className="relative text-gray-500 transition hover:text-gray-700"
          >
            <Bell className="h-4 w-4 xl:h-5 xl:w-5" />
            <span className="absolute -top-0.5 -inset-e-0.5 h-1.5 w-1.5 rounded-full border-2 border-[#F4F5F7] bg-red-500 xl:h-2 xl:w-2"></span>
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
                    clearAuthSession();
                    navigate("/login");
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
      expanded={showBottomIcons}
      onToggle={() => setShowBottomIcons((current) => !current)}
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
          <Route path="/" element={<Navigate to="home/overview" replace />} />
          <Route path="home/*" element={<IndividualHome />} />
          <Route path="documents/*" element={<IndividualDocuments />} />
          <Route path="assistant/*" element={<IndividualAssistant />} />
          <Route path="billing/*" element={<IndividualBilling />} />
          <Route path="support/*" element={<IndividualSupport />} />
          <Route path="account/*" element={<IndividualAccount />} />
          <Route
            path="*"
            element={
              <div className="p-8 text-center text-slate-500">Page Not Found</div>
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
