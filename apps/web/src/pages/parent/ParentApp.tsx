import {
  BarChart2,
  Bell,
  BookOpen,
  Bot,
  Bus,
  Calendar,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  CreditCard,
  FileCheck,
  FileText,
  Headphones,
  Heart,
  LogOut,
  Megaphone,
  MessageSquare,
  Settings,
  ShieldCheck,
  User,
  UserCheck,
  Users,
} from "lucide-react";
import { type ElementType, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import NotificationDrawer from "../../components/NotificationDrawer";
import {
  ActionToolbar,
  FooterAppWindowFrame,
  matchesFooterAppPath,
  RightSidebarRail,
  useFooterAppManager,
} from "../../components/workspace-shell";
import FooterAppsPanel from "../../footer-apps/FooterAppsPanel";
import {
  createFooterAppPlatform,
  FooterAppRouteFallback,
  resolveActiveFooterAppConfig,
  resolveActiveFooterAppTab,
} from "../../footer-apps/platform";
import { useUpdateAnyFooterAppPreference } from "../../hooks/footer-apps/useFooterApps";
import { useParentNotifications, useRealtimeParentNotifications } from "../../hooks/parent";
import apiClient from "../../lib/api-client";
import { logoutAuthSession, useAuthSession } from "../../lib/auth-session";
import type { FooterAppId } from "../../types/footer-apps";
import { applyAppearanceVars } from "../admin-school/SettingsPage/Appearance";
import ParentAnnouncements from "./Announcements";
import ParentAssignments from "./Assignments";
import ParentAttendance from "./Attendance";
import ParentChildren from "./Children";
import ParentCompare from "./Compare";
import ParentConciergeAI from "./ConciergeAI";
import ParentConferences from "./Conferences";
import ParentDashboard from "./Dashboard";
import ParentExams from "./Exams";
import ParentFees from "./Fees";
import ParentForms from "./Forms";
import ParentGradesPage from "./Grades";
import ParentMessages from "./Messages";
import ParentNotificationCenterPanel from "./ParentNotificationCenterPanel";
import ParentProfile from "./Profile";
import ParentSafeArrival from "./SafeArrival";
import ParentSupport from "./Support";
import ParentTransport from "./Transport";
import ParentVolunteers from "./Volunteers";

export const parentPageToPathMap: Record<string, string> = {
  Dashboard: "dashboard",
  "My Children": "my-children",
  Grades: "grades",
  Attendance: "attendance",
  Assignments: "assignments",
  Exams: "exams",
  Messages: "messages",
  Fees: "fees",
  Announcements: "announcements",
  Profile: "profile",
  Support: "support",
  "Safe Arrival": "safe-arrival",
  Conferences: "conferences",
  Forms: "forms",
  Volunteers: "volunteers",
  Transport: "transport",
  Compare: "compare",
  "AI Assistant": "ai-assistant",
};

export const parentHeaderButtonsConfig: Record<
  string,
  { icon: ElementType; label: string; key: string }[]
> = {
  Dashboard: [{ icon: CalendarDays, label: "Overview", key: "overview" }],
  "My Children": [
    { icon: Users, label: "Children", key: "children" },
    { icon: User, label: "Child Detail", key: "child-detail" },
  ],
  Grades: [
    { icon: BarChart2, label: "All Grades", key: "all-grades" },
    { icon: FileCheck, label: "Report Card", key: "report-card" },
  ],
  Attendance: [
    { icon: UserCheck, label: "Summary", key: "summary" },
    { icon: Calendar, label: "History", key: "history" },
  ],
  Assignments: [
    { icon: ClipboardList, label: "All Assignments", key: "all-assignments" },
    { icon: FileCheck, label: "Pending", key: "pending" },
  ],
  Exams: [
    { icon: Calendar, label: "Schedule", key: "schedule" },
    { icon: BarChart2, label: "Results", key: "results" },
  ],
  Messages: [
    { icon: MessageSquare, label: "Inbox", key: "inbox" },
    { icon: BookOpen, label: "Compose", key: "compose" },
  ],
  Fees: [
    { icon: CreditCard, label: "Outstanding", key: "outstanding" },
    { icon: FileCheck, label: "History", key: "history" },
  ],
  Announcements: [{ icon: Megaphone, label: "Feed", key: "feed" }],
  Profile: [
    { icon: User, label: "My Profile", key: "my-profile" },
    { icon: Settings, label: "Preferences", key: "preferences" },
    { icon: Bell, label: "Notifications", key: "notifications" },
  ],
  Support: [
    { icon: Headphones, label: "Help Center", key: "help-center" },
    { icon: MessageSquare, label: "Submit Ticket", key: "submit-ticket" },
  ],
  "Safe Arrival": [
    { icon: ShieldCheck, label: "Report Absence", key: "report" },
    { icon: ClipboardList, label: "My Reports", key: "history" },
  ],
  Conferences: [
    { icon: Calendar, label: "Book Slot", key: "book" },
    { icon: UserCheck, label: "My Bookings", key: "my-bookings" },
  ],
  Forms: [
    { icon: FileCheck, label: "Pending Forms", key: "pending" },
    { icon: ClipboardList, label: "Signed Forms", key: "signed" },
  ],
  Volunteers: [
    { icon: Heart, label: "Opportunities", key: "opportunities" },
    { icon: UserCheck, label: "My Sign-ups", key: "my-signups" },
  ],
  Transport: [{ icon: Bus, label: "My Route", key: "my-route" }],
  Compare: [{ icon: BarChart2, label: "Compare Children", key: "overview" }],
  "AI Assistant": [{ icon: Bot, label: "Chat", key: "chat" }],
};

const parentSidebarItems = [
  {
    icon: CalendarDays,
    pageLabel: "Dashboard",
    railLabel: "Home",
    color: "text-emerald-500",
  },
  {
    icon: Users,
    pageLabel: "My Children",
    railLabel: "Children",
    color: "text-indigo-500",
  },
  {
    icon: BarChart2,
    pageLabel: "Grades",
    railLabel: "Grades",
    color: "text-amber-500",
  },
  {
    icon: UserCheck,
    pageLabel: "Attendance",
    railLabel: "Attendance",
    color: "text-green-500",
  },
  {
    icon: ClipboardList,
    pageLabel: "Assignments",
    railLabel: "Tasks",
    color: "text-orange-500",
  },
  {
    icon: FileCheck,
    pageLabel: "Exams",
    railLabel: "Exams",
    color: "text-rose-500",
  },
  {
    icon: MessageSquare,
    pageLabel: "Messages",
    railLabel: "Messages",
    color: "text-sky-500",
  },
  {
    icon: CreditCard,
    pageLabel: "Fees",
    railLabel: "Fees",
    color: "text-violet-500",
  },
  {
    icon: Megaphone,
    pageLabel: "Announcements",
    railLabel: "News",
    color: "text-pink-500",
  },
  {
    icon: User,
    pageLabel: "Profile",
    railLabel: "Profile",
    color: "text-slate-500",
  },
  {
    icon: Headphones,
    pageLabel: "Support",
    railLabel: "Support",
    color: "text-lime-500",
  },
  {
    icon: ShieldCheck,
    pageLabel: "Safe Arrival",
    railLabel: "Arrival",
    color: "text-rose-500",
  },
  {
    icon: Calendar,
    pageLabel: "Conferences",
    railLabel: "Meetings",
    color: "text-cyan-500",
  },
  {
    icon: FileText,
    pageLabel: "Forms",
    railLabel: "Forms",
    color: "text-fuchsia-500",
  },
  {
    icon: Heart,
    pageLabel: "Volunteers",
    railLabel: "Volunteer",
    color: "text-pink-500",
  },
  {
    icon: Bus,
    pageLabel: "Transport",
    railLabel: "Transport",
    color: "text-amber-500",
  },
  {
    icon: BarChart2,
    pageLabel: "Compare",
    railLabel: "Compare",
    color: "text-teal-500",
  },
  {
    icon: Bot,
    pageLabel: "AI Assistant",
    railLabel: "Assistant",
    color: "text-indigo-500",
  },
];

export default function ParentApp() {
  const { t, i18n } = useTranslation();
  const { user } = useAuthSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const updateFooterAppPreference = useUpdateAnyFooterAppPreference("parent");
  const { data: shellNotifications = [] } = useParentNotifications();
  const profileRef = useRef<HTMLDivElement>(null);

  useRealtimeParentNotifications();

  useEffect(() => {
    apiClient
      .get("/settings/appearance")
      .then((res) => {
        if (res.data?.data) applyAppearanceVars(res.data.data);
      })
      .catch((error: unknown) => {
        console.warn("Failed to load parent appearance settings", error);
      });
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    if (profileOpen) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [profileOpen]);

  const userName: string = user.name || user.email || "Parent";
  const userInitials = userName
    .split(" ")
    .map((w: string) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
  const unreadNotificationCount = shellNotifications.filter(
    (notification) => !notification.read,
  ).length;
  const notificationButtonLabel =
    unreadNotificationCount > 0
      ? t("parent.notifications.openWithUnread", {
          defaultValue: `Open notifications (${unreadNotificationCount} unread)`,
          count: unreadNotificationCount,
        })
      : t("parent.notifications.open", {
          defaultValue: "Open notifications",
        });

  const activePage = useMemo(() => {
    const segment = location.pathname.split("/").filter(Boolean)[1];
    const entry = Object.entries(parentPageToPathMap).find(([, p]) => p === segment);
    return entry?.[0] || "Dashboard";
  }, [location.pathname]);

  const { appConfigs, footerApps } = useMemo(() => createFooterAppPlatform("parent"), []);

  const footerDock = useFooterAppManager({
    items: footerApps,
    pathname: location.pathname,
    navigate,
    defaultBasePath: "/p/dashboard/overview",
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

  const activeSubPage = useMemo(() => {
    if (activeFooterAppConfig) {
      return activeFooterAppTab?.label || activeFooterAppConfig.tabs[0]?.label || "";
    }

    const parts = location.pathname.split("/").filter(Boolean);
    if (parts.length > 2) {
      const btn = parentHeaderButtonsConfig[activePage]?.find((b) => b.key === parts[2]);
      if (btn) return btn.label;
    }
    return parentHeaderButtonsConfig[activePage]?.[0]?.label || "";
  }, [activeFooterAppConfig, activeFooterAppTab, location.pathname, activePage]);

  const handlePageChange = (label: string) => {
    const path = parentPageToPathMap[label];
    const firstKey = parentHeaderButtonsConfig[label]?.[0]?.key || "";
    navigate(`/p/${path}/${firstKey}`);
  };

  const handleSubPageChange = (key: string) => {
    navigate(`/p/${parentPageToPathMap[activePage]}/${key}`);
  };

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

  const rightRailItems = parentSidebarItems.map((item) => ({
    label: item.railLabel,
    icon: item.icon,
    color: item.color,
    active: !activeFooterAppConfig && activePage === item.pageLabel,
    ariaLabel: item.pageLabel,
    title: item.pageLabel,
    onClick: () => handlePageChange(item.pageLabel),
  }));

  const routeContent = (
    <Routes>
      <Route path="/p/dashboard/*" element={<ParentDashboard />} />
      <Route path="/p/my-children/*" element={<ParentChildren />} />
      <Route path="/p/grades/*" element={<ParentGradesPage />} />
      <Route path="/p/attendance/*" element={<ParentAttendance />} />
      <Route path="/p/assignments/*" element={<ParentAssignments />} />
      <Route path="/p/exams/*" element={<ParentExams />} />
      <Route path="/p/messages/*" element={<ParentMessages />} />
      <Route path="/p/fees/*" element={<ParentFees />} />
      <Route path="/p/announcements/*" element={<ParentAnnouncements />} />
      <Route path="/p/profile/*" element={<ParentProfile />} />
      <Route path="/p/support/*" element={<ParentSupport />} />
      <Route path="/p/safe-arrival/*" element={<ParentSafeArrival />} />
      <Route path="/p/conferences/*" element={<ParentConferences />} />
      <Route path="/p/forms/*" element={<ParentForms />} />
      <Route path="/p/volunteers/*" element={<ParentVolunteers />} />
      <Route path="/p/transport/*" element={<ParentTransport />} />
      <Route path="/p/compare/*" element={<ParentCompare />} />
      <Route path="/p/ai-assistant/*" element={<ParentConciergeAI />} />
      <Route
        path="/p/apps/:appId"
        element={
          <FooterAppRouteFallback appConfigs={appConfigs} defaultRoute="/p/dashboard/overview" />
        }
      />
      <Route path="/p/apps/:appId/:tabId" element={<div className="flex h-full w-full" />} />
      <Route path="*" element={<Navigate to="/p/dashboard/overview" replace />} />
    </Routes>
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
    <div className="flex flex-col h-screen font-sans overflow-hidden text-sm md:text-base relative">
      <div className="bg-mesh-light">
        <div className="bg-dot-pattern"></div>
      </div>
      {/* ── Header ── */}
      <header className="px-2 md:px-1 pt-2 md:pt-1 pb-2 md:pb-4 shrink-0 relative z-20">
        <div
          className="rounded-2xl md:rounded-3xl p-2 md:p-3 flex flex-row justify-between items-center gap-2 md:gap-4 glass-header"
          style={{ color: "var(--app-header-text, #1e73eb)" }}
        >
          {/* Sub-nav tabs */}
          <nav
            className="flex rounded-xl md:rounded-2xl text-white/70 overflow-x-auto no-scrollbar shadow-sm w-fit shrink-0"
            role="tablist"
            style={{
              backgroundColor: "var(--app-subnav-bg, #1e3a5f)",
              color: "var(--app-subnav-text, #FFFFFF)",
            }}
          >
            {(activeFooterAppConfig && activeFooterAppId
              ? activeFooterAppConfig.tabs.map((tab) => ({
                  icon: tab.icon,
                  label: tab.label,
                  key: tab.id,
                  onSelect: () => handleFooterAppTabChange(activeFooterAppId, tab.id),
                }))
              : (parentHeaderButtonsConfig[activePage] || []).map((btn) => ({
                  ...btn,
                  onSelect: () => handleSubPageChange(btn.key),
                }))
            ).map((btn, idx) => {
              const isActive = activeSubPage === btn.label || (!activeSubPage && idx === 0);
              return (
                <button
                  key={idx}
                  onClick={btn.onSelect}
                  role="tab"
                  aria-selected={isActive}
                  className={`btn-magnetic flex items-center gap-0.5 sm:gap-1 md:gap-1.5 px-1.5 sm:px-2 md:px-2.5 xl:px-3 py-1 sm:py-1.5 md:py-2 whitespace-nowrap text-white font-medium cursor-pointer ${
                    isActive ? "bg-white/20 shadow-inner rounded-md" : "hover:bg-white/10"
                  }`}
                >
                  <btn.icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                  <span className="text-[10px] sm:text-xs md:text-sm">{btn.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right: Bell + Profile */}
          <div className="flex items-center gap-2 sm:gap-3 xl:gap-4 shrink-0">
            <button
              onClick={() => setNotificationOpen(true)}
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

            <div className="relative" ref={profileRef}>
              <button
                onClick={() => setProfileOpen((p) => !p)}
                aria-haspopup="true"
                aria-expanded={profileOpen}
                aria-label="User menu"
                className="flex items-center gap-2 cursor-pointer"
              >
                <div
                  className="w-7 h-7 xl:w-8 xl:h-8 rounded-full text-white flex items-center justify-center text-xs xl:text-sm font-bold shadow-sm"
                  style={{ backgroundColor: "var(--app-primary, #10B981)" }}
                >
                  {userInitials}
                </div>
                <span className="text-xs xl:text-sm font-medium text-gray-700 hidden xl:block">
                  {userName}
                </span>
                <ChevronDown
                  className={`w-3 h-3 xl:w-4 xl:h-4 text-gray-500 hidden xl:block transition-transform ${profileOpen ? "rotate-180" : ""}`}
                />
              </button>

              {profileOpen && (
                <div
                  role="menu"
                  className="absolute inset-e-0 top-full mt-2 w-56 bg-white rounded-xl shadow-lg border border-gray-100 py-1 z-100"
                >
                  <div className="px-4 py-3 border-b border-gray-100">
                    <p className="text-sm font-semibold text-gray-900 truncate">{userName}</p>
                    <p className="text-xs text-gray-500 truncate">{user.email || ""}</p>
                    <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-medium rounded-full bg-emerald-50 text-emerald-600">
                      Parent
                    </span>
                  </div>
                  <button
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      handlePageChange("Profile");
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
                  >
                    <User className="w-4 h-4 text-gray-400" aria-hidden="true" />
                    My Profile
                  </button>
                  <div className="border-t border-gray-100 my-1" role="separator" />
                  <button
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      void logoutAuthSession().finally(() => navigate("/login"));
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ── Content + Sidebar Row ── */}
      <div className="flex flex-1 min-h-0">
        {/* Main content */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <main id="parent-main" className="flex-1 flex flex-col relative min-w-0 min-h-0">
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
                      "/p/dashboard/overview",
                  )
                : handlePageChange(activePage)
            }
          />
        </div>

        {/* ── Right Sidebar ── */}
        <RightSidebarRail
          isOpen={sidebarOpen}
          language={i18n.language}
          items={rightRailItems}
          onToggle={() => setSidebarOpen((current) => !current)}
        />
      </div>

      <NotificationDrawer isOpen={notificationOpen} onClose={() => setNotificationOpen(false)}>
        <ParentNotificationCenterPanel
          variant="drawer"
          onClose={() => setNotificationOpen(false)}
        />
      </NotificationDrawer>
    </div>
  );
}
