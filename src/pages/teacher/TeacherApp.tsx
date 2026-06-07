import {
  AlertCircle,
  Award,
  BarChart2,
  Bell,
  BookMarked,
  BookOpen,
  BookUser,
  Brain,
  Bus,
  Calendar,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileCheck,
  GraduationCap,
  Grid,
  Grid2X2,
  Headphones,
  HeartPulse,
  LogOut,
  Megaphone,
  MessageCircleQuestion,
  MessageSquare,
  PieChart,
  Plus,
  Settings,
  User,
  UserCheck,
  Video,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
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
  FooterAppWindowFrame,
  matchesFooterAppPath,
  SubnavTabs,
  useFooterAppManager,
} from "../../components/workspace-shell";
import FooterAppsPanel from "../../footer-apps/FooterAppsPanel";
import {
  FooterAppRouteFallback,
  createFooterAppPlatform,
  resolveActiveFooterAppConfig,
  resolveActiveFooterAppTab,
} from "../../footer-apps/platform";
import { useUpdateAnyFooterAppPreference } from "../../hooks/footer-apps/useFooterApps";
import {
  useRealtimeTeacherNotifications,
  useTeacherNotifications,
} from "../../hooks/teacher/useTeacherNotifications";
import { useTeacherProfile } from "../../hooks/teacher/useTeacherProfile";
import apiClient from "../../lib/api-client";
import { logoutAuthSession } from "../../lib/auth-session";
import type { FooterAppId } from "../../types/footer-apps";
import { applyAppearanceVars } from "../admin-school/SettingsPage/Appearance";
import Announce from "./Announce";
import TeacherAssignments from "./Assignments";
import TeacherAttendance from "./Attendance";
import Behavior from "./Behavior";
import TeacherConcierge from "./ConciergeAI";
import TeacherExams from "./Exams";
import Gradebook from "./Gradebook";
import TeacherHealth from "./Health";
import Lessons from "./Lessons";
import Meetings from "./Meetings";
import TeacherMessages from "./Messages";
import MyClasses from "./MyClasses";
import Polls from "./Polls";
import Portfolios from "./Portfolios";
import TeacherProfile from "./Profile";
import TeacherReports from "./Reports";
import Seating from "./Seating";
import Support from "./Support";
import TeacherNotificationCenterPanel from "./TeacherNotificationCenterPanel";
import Today from "./Today";
import TeacherTransport from "./Transport";

const teacherPageToPathMap: Record<string, string> = {
  Today: "today",
  "My Classes": "my-classes",
  Attendance: "attendance",
  Health: "health",
  Transport: "transport",
  Lessons: "lessons",
  Assignments: "assignments",
  Gradebook: "gradebook",
  Exams: "exams",
  Messages: "messages",
  Announce: "announce",
  Behavior: "behavior",
  Meetings: "meetings",
  Reports: "reports",
  "Concierge AI": "concierge",
  Profile: "profile",
  Support: "support",
  Portfolios: "portfolios",
  Polls: "polls",
  Seating: "seating",
};

export const teacherHeaderButtonsConfig: Record<
  string,
  { icon: React.ElementType; label: string; key: string }[]
> = {
  Today: [
    { icon: CalendarDays, label: "Command Center", key: "command-center" },
  ],
  "My Classes": [
    { icon: BookOpen, label: "All Classes", key: "all-classes" },
    { icon: FileCheck, label: "Class Detail", key: "class-detail" },
    { icon: Calendar, label: "My Timetable", key: "my-timetable" },
  ],
  Attendance: [
    { icon: UserCheck, label: "Take Attendance", key: "take-attendance" },
    { icon: Calendar, label: "History", key: "history" },
    { icon: BarChart2, label: "Reports", key: "reports" },
  ],
  Health: [{ icon: HeartPulse, label: "Student Health", key: "student-health" }],
  Transport: [{ icon: Bus, label: "Routes", key: "routes" }],
  Lessons: [
    { icon: Calendar, label: "Calendar", key: "calendar" },
    { icon: BookMarked, label: "Create Plan", key: "create-plan" },
    { icon: BookOpen, label: "My Plans", key: "my-plans" },
    { icon: FileCheck, label: "Resources", key: "resources" },
    { icon: GraduationCap, label: "Curriculum", key: "curriculum" },
    { icon: Brain, label: "AI Plans", key: "ai-plans" },
    { icon: BookMarked, label: "Blueprints", key: "blueprints" },
  ],
  Assignments: [
    { icon: ClipboardList, label: "All Assignments", key: "all-assignments" },
    { icon: BookMarked, label: "Create New", key: "create-new" },
    { icon: FileCheck, label: "Submissions", key: "submissions" },
    { icon: Brain, label: "Speed Grader", key: "speed-grader" },
    { icon: Award, label: "Rubrics", key: "rubrics" },
    { icon: UserCheck, label: "Differentiated", key: "differentiated" },
  ],
  Gradebook: [
    { icon: BookMarked, label: "Grade Entry", key: "grade-entry" },
    { icon: Brain, label: "Mastery View", key: "mastery-view" },
    { icon: BarChart2, label: "Reports", key: "reports" },
    { icon: MessageSquare, label: "Comment Bank", key: "comment-bank" },
    { icon: Award, label: "Standards", key: "standards" },
  ],
  Exams: [
    { icon: Calendar, label: "Schedule", key: "schedule" },
    { icon: BookMarked, label: "Marks Entry", key: "marks-entry" },
    { icon: BarChart2, label: "Results", key: "results" },
    { icon: Brain, label: "AI Generator", key: "ai-generator" },
    { icon: AlertCircle, label: "Integrity", key: "integrity" },
  ],
  Messages: [
    { icon: MessageSquare, label: "Inbox", key: "inbox" },
    { icon: BookMarked, label: "Compose", key: "compose" },
    { icon: Settings, label: "Defaults", key: "defaults" },
    { icon: Bell, label: "Notifications", key: "notifications" },
    { icon: ClipboardList, label: "SLA Policies", key: "sla-policies" },
    { icon: FileCheck, label: "Legal Templates", key: "legal-templates" },
    { icon: BookOpen, label: "Email Templates", key: "email-templates" },
    { icon: PieChart, label: "Appearance", key: "appearance" },
  ],
  Announce: [
    { icon: Megaphone, label: "Feed", key: "feed" },
    { icon: BookMarked, label: "Create", key: "create" },
  ],
  Behavior: [
    { icon: ClipboardList, label: "Behavior Log", key: "behavior-log" },
    { icon: BookMarked, label: "Add Note", key: "add-note" },
    { icon: Brain, label: "Praise Board", key: "praise-board" },
  ],
  Meetings: [
    { icon: Calendar, label: "Upcoming", key: "upcoming" },
    { icon: Video, label: "Schedule", key: "schedule" },
    { icon: UserCheck, label: "Office Hours", key: "office-hours" },
    { icon: CalendarDays, label: "Parent Conferences", key: "ptc" },
  ],
  Reports: [
    { icon: BarChart2, label: "Class Analytics", key: "class-analytics" },
    { icon: Brain, label: "Student Progress", key: "student-progress" },
    { icon: AlertCircle, label: "At-Risk", key: "at-risk" },
  ],
  "Concierge AI": [
    { icon: Brain, label: "AI Assistant", key: "assistant" },
    { icon: ClipboardList, label: "Class Tasks", key: "class-tasks" },
    {
      icon: UserCheck,
      label: "Attendance Insights",
      key: "attendance-insights",
    },
    { icon: BookMarked, label: "Grading Help", key: "grading-help" },
    {
      icon: MessageSquare,
      label: "Communication Drafts",
      key: "communication-drafts",
    },
    { icon: Settings, label: "AI Settings", key: "ai-settings" },
  ],
  Profile: [
    { icon: User, label: "My Profile", key: "my-profile" },
    { icon: Settings, label: "Preferences", key: "preferences" },
    { icon: Bell, label: "Notifications", key: "notifications" },
  ],
  Support: [
    { icon: Headphones, label: "Help Center", key: "help-center" },
    { icon: MessageSquare, label: "Submit Ticket", key: "submit-ticket" },
  ],
  Portfolios: [
    { icon: BookUser, label: "All Students", key: "overview" },
    { icon: User, label: "By Student", key: "by-student" },
  ],
  Polls: [
    { icon: MessageCircleQuestion, label: "Active", key: "active" },
    { icon: BarChart2, label: "Results", key: "results" },
    { icon: Plus, label: "Create", key: "create" },
  ],
  Seating: [
    { icon: Grid2X2, label: "Charts", key: "charts" },
    { icon: Grid, label: "Builder", key: "builder" },
  ],
};

const sidebarItems = [
  { icon: CalendarDays, label: "Today", color: "text-sky-400" },
  { icon: BookOpen, label: "My Classes", color: "text-indigo-400" },
  { icon: UserCheck, label: "Attendance", color: "text-green-400" },
  { icon: HeartPulse, label: "Health", color: "text-rose-400" },
  { icon: Bus, label: "Transport", color: "text-amber-400" },
  { icon: BookMarked, label: "Lessons", color: "text-purple-400" },
  { icon: ClipboardList, label: "Assignments", color: "text-orange-400" },
  { icon: BarChart2, label: "Gradebook", color: "text-yellow-400" },
  { icon: FileCheck, label: "Exams", color: "text-red-400" },
  { icon: MessageSquare, label: "Messages", color: "text-blue-400" },
  { icon: Megaphone, label: "Announce", color: "text-pink-400" },
  { icon: AlertCircle, label: "Behavior", color: "text-amber-400" },
  { icon: Video, label: "Meetings", color: "text-teal-400" },
  { icon: PieChart, label: "Reports", color: "text-cyan-400" },
  { icon: Brain, label: "Concierge AI", color: "text-fuchsia-400" },
  { icon: BookUser, label: "Portfolios", color: "text-violet-400" },
  { icon: MessageCircleQuestion, label: "Polls", color: "text-rose-400" },
  { icon: Grid2X2, label: "Seating", color: "text-emerald-400" },
  { icon: User, label: "Profile", color: "text-gray-400" },
  { icon: Headphones, label: "Support", color: "text-lime-400" },
];

export default function TeacherApp() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const updateFooterAppPreference = useUpdateAnyFooterAppPreference("teacher");
  const { data: shellNotifications = [] } = useTeacherNotifications();
  const { data: shellProfile } = useTeacherProfile();
  const profileRef = useRef<HTMLDivElement>(null);

  useRealtimeTeacherNotifications();

  useEffect(() => {
    apiClient
      .get("/settings/appearance")
      .then((res) => {
        if (res.data?.data) applyAppearanceVars(res.data.data);
      })
      .catch((error: unknown) => {
        if (import.meta.env.DEV) {
          const message =
            error instanceof Error ? error.message : "Unknown appearance error";
          console.warn("Teacher appearance settings could not be loaded", message);
        }
      });
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(e.target as Node)
      ) {
        setProfileOpen(false);
      }
    };
    if (profileOpen) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [profileOpen]);

  const userName =
    shellProfile?.name ||
    shellProfile?.email ||
    t("teacher.profile.fallbackName", { defaultValue: "Teacher" });
  const userEmail = shellProfile?.email ?? "";
  const userInitials = userName
    .trim()
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) || "T";
  const unreadNotificationCount = shellNotifications.filter(
    (notification) => !notification.read,
  ).length;
  const notificationButtonLabel =
    unreadNotificationCount > 0
      ? t("teacher.notifications.openWithUnread", {
          defaultValue: `Open notifications (${unreadNotificationCount} unread)`,
          count: unreadNotificationCount,
        })
      : t("teacher.notifications.open", {
          defaultValue: "Open notifications",
        });

  const activePage = useMemo(() => {
    const segment = location.pathname.split("/").filter(Boolean)[1];
    const entry = Object.entries(teacherPageToPathMap).find(
      ([, p]) => p === segment,
    );
    return entry?.[0] || "Today";
  }, [location.pathname]);

  const activeSubPage = useMemo(() => {
    const parts = location.pathname.split("/").filter(Boolean);
    if (parts.length > 2) {
      const btn = teacherHeaderButtonsConfig[activePage]?.find(
        (b) => b.key === parts[2],
      );
      if (btn) return btn.label;
    }
    return teacherHeaderButtonsConfig[activePage]?.[0]?.label || "";
  }, [location.pathname, activePage]);

  const { appConfigs, footerApps } = useMemo(
    () => createFooterAppPlatform("teacher"),
    [],
  );

  const footerDock = useFooterAppManager({
    items: footerApps,
    pathname: location.pathname,
    navigate,
    defaultBasePath: "/t/today/command-center",
  });

  const handlePageChange = (label: string) => {
    const path = teacherPageToPathMap[label];
    const firstKey = teacherHeaderButtonsConfig[label]?.[0]?.key || "";
    navigate(`/t/${path}/${firstKey}`);
  };

  const handleSubPageChange = (key: string) => {
    navigate(`/t/${teacherPageToPathMap[activePage]}/${key}`);
  };

  const activeFooterAppConfig = useMemo(
    () =>
      resolveActiveFooterAppConfig(
        location.pathname,
        footerDock.activeItemId,
        appConfigs,
      ),
    [appConfigs, footerDock.activeItemId, location.pathname],
  );

  const activeFooterAppId = activeFooterAppConfig?.id ?? null;

  const activeFooterAppTab = useMemo(
    () =>
      resolveActiveFooterAppTab(location.pathname, activeFooterAppId, appConfigs),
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
    : (teacherHeaderButtonsConfig[activePage] || []).map((btn) => ({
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
              "/t/today/command-center",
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
        teacherHeaderButtonsConfig[activePage]?.find(
          (item) => item.label === activeSubPage,
        )?.key ||
        teacherHeaderButtonsConfig[activePage]?.[0]?.key ||
        ""
      }
      onSelect={handleSubPageChange}
    />
  );

  const routeContent = (
    <Routes>
      <Route path="/t/today/*" element={<Today />} />
      <Route path="/t/my-classes/*" element={<MyClasses />} />
      <Route path="/t/attendance/*" element={<TeacherAttendance />} />
      <Route path="/t/health/*" element={<TeacherHealth />} />
      <Route path="/t/transport/*" element={<TeacherTransport />} />
      <Route path="/t/lessons/*" element={<Lessons />} />
      <Route path="/t/assignments/*" element={<TeacherAssignments />} />
      <Route path="/t/gradebook/*" element={<Gradebook />} />
      <Route path="/t/exams/*" element={<TeacherExams />} />
      <Route path="/t/messages/*" element={<TeacherMessages />} />
      <Route path="/t/announce/*" element={<Announce />} />
      <Route path="/t/behavior/*" element={<Behavior />} />
      <Route path="/t/meetings/*" element={<Meetings />} />
      <Route path="/t/reports/*" element={<TeacherReports />} />
      <Route path="/t/concierge/*" element={<TeacherConcierge />} />
      <Route path="/t/profile/*" element={<TeacherProfile />} />
      <Route path="/t/support/*" element={<Support />} />
      <Route path="/t/portfolios/*" element={<Portfolios />} />
      <Route path="/t/polls/*" element={<Polls />} />
      <Route path="/t/seating/*" element={<Seating />} />
      <Route
        path="/t/apps/:appId"
        element={
          <FooterAppRouteFallback
            appConfigs={appConfigs}
            defaultRoute="/t/today/command-center"
          />
        }
      />
      <Route
        path="/t/apps/:appId/:tabId"
        element={<div className="flex h-full w-full" />}
      />
      <Route
        path="*"
        element={<Navigate to="/t/today/command-center" replace />}
      />
    </Routes>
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
    >
      <div className="bg-mesh-light"><div className="bg-dot-pattern"></div></div>
      {/* ── Header ── */}
      <header className="px-2 md:px-1 pt-2 md:pt-1 pb-2 md:pb-4 shrink-0 relative z-20">
        <div
          className="rounded-2xl md:rounded-3xl p-2 md:p-3 flex flex-row justify-between items-center gap-2 md:gap-4 glass-header"
          style={{ color: "var(--app-header-text, #1e73eb)" }}
        >
          {/* Sub-nav tabs */}
          {headerLeft}

          {/* Right: Bell + Profile */}
          <div className="flex items-center gap-2 sm:gap-3 xl:gap-4 shrink-0">
            <button
              onClick={() => setNotificationOpen(true)}
              aria-label={notificationButtonLabel}
              className="relative text-gray-500 hover:text-gray-700 cursor-pointer"
            >
              <Bell className="w-4 h-4 xl:w-5 xl:h-5" aria-hidden="true" />
              {unreadNotificationCount > 0 ? (
                <span className="absolute -top-0.5 -inset-e-0.5 w-1.5 h-1.5 xl:w-2 xl:h-2 bg-red-500 rounded-full border-2 border-gray-100">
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
                  style={{ backgroundColor: "var(--app-primary, #4F46E5)" }}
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
                    <p className="text-sm font-semibold text-gray-900 truncate">
                      {userName}
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      {userEmail}
                    </p>
                    <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-medium rounded-full bg-indigo-50 text-indigo-600">
                      Teacher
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
                    <User
                      className="w-4 h-4 text-gray-400"
                      aria-hidden="true"
                    />
                    My Profile
                  </button>
                  <div
                    className="border-t border-gray-100 my-1"
                    role="separator"
                  />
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
          <main
            id="teacher-main"
            className="flex-1 flex flex-col relative min-w-0 min-h-0"
          >
            {shellContent}
          </main>

          {/* Bottom bar */}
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
                      "/t/today/command-center",
                  )
                : handlePageChange(activePage)
            }
          />
        </div>

        {/* ── Right Sidebar ── */}
        <div className="relative flex shrink-0 z-50">
          {/* Toggle button */}
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
            aria-expanded={sidebarOpen}
            className="flex absolute top-1/2 -translate-y-1/2 -inset-s-2.5 sm:-inset-s-3 xl:-inset-s-4 w-5 h-5 sm:w-6 sm:h-6 xl:w-8 xl:h-8 bg-white rounded-full shadow-md items-center justify-center text-gray-500 hover:text-gray-800 transition-all duration-300 ease-in-out z-60 cursor-pointer"
          >
            {sidebarOpen ? (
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

          {/* Collapsible panel */}
          <div
            className={`flex transition-all duration-300 ease-in-out overflow-hidden ${sidebarOpen ? "" : "w-0"}`}
          >
            {/* Accent strip */}
            <div className="flex flex-col pt-13 md:pt-18 xl:pt-24">
              <div
                className="rounded-s-xl md:rounded-s-2xl w-3 md:w-4 xl:w-5 flex-1 shadow-sm -me-px"
                style={{
                  backgroundColor: "var(--app-sidebar-accent, #162d4a)",
                }}
              />
            </div>

            {/* Glass sidebar */}
            <div
              className="flex flex-col items-center py-1 md:py-1.5 lg:py-2 glass-panel w-14 sm:w-16 md:w-18 lg:w-20 xl:w-24 rounded-ss-2xl md:rounded-ss-3xl xl:rounded-ss-[2.5rem] overflow-hidden flex-1 z-20"
              style={{ color: "var(--app-sidebar-text, #6B7280)" }}
            >
              <nav
                aria-label="Teacher navigation"
                className="flex flex-col flex-1 w-full px-1 sm:px-1.5 md:px-2 xl:px-3 min-h-0"
              >
                {sidebarItems.map((item, i, arr) => {
                  const isActive =
                    !activeFooterAppConfig && activePage === item.label;
                  const isConcierge = item.label === "Concierge AI";
                  return (
                    <div
                      key={i}
                      className="flex flex-col items-center flex-1 min-h-0"
                    >
                      <button
                        onClick={() => handlePageChange(item.label)}
                        aria-current={isActive ? "page" : undefined}
                        className={`btn-magnetic flex flex-col items-center justify-center gap-0 md:gap-0.5 flex-1 w-full px-0.5 md:px-0 rounded-md md:rounded-lg xl:rounded-xl cursor-pointer py-0.5 ${
                          isActive && !isConcierge
                            ? "text-white glow-primary"
                            : isActive && isConcierge
                              ? "bg-linear-to-r from-indigo-500 via-purple-500 to-pink-500 text-white animate-neon"
                              : !isActive && isConcierge
                                ? "text-fuchsia-500 animate-neon border border-fuchsia-200/50 bg-fuchsia-100/10 hover:bg-fuchsia-100/30 shadow-[0_0_15px_rgba(236,72,153,0.3)] my-0.5"
                                : "hover:bg-slate-100/40"
                        }`}
                        style={
                          isActive && !isConcierge
                            ? { backgroundColor: "var(--app-primary, #4F46E5)" }
                            : undefined
                        }
                      >
                        <div className={`${isActive ? "text-white" : item.color} drop-shadow-sm`}>
                          <item.icon
                            className={`w-4 h-4 md:w-5 md:h-5 xl:w-6 xl:h-6 ${isConcierge ? "animate-float" : ""}`}
                            aria-hidden="true"
                          />
                        </div>
                        <span className="text-[7px] sm:text-[8px] md:text-[9px] xl:text-[10px] font-extrabold text-center leading-tight px-0.5 uppercase tracking-wide">
                          {item.label}
                        </span>
                      </button>
                      {i < arr.length - 1 && (
                        <svg
                          width="100%"
                          height="4"
                          viewBox="0 0 100 6"
                          preserveAspectRatio="none"
                          className="w-full shrink-0"
                          aria-hidden="true"
                        >
                          <line
                            x1="10"
                            y1="3"
                            x2="90"
                            y2="3"
                            stroke="#C7D2FE"
                            strokeWidth="0.8"
                            strokeOpacity="0.5"
                            strokeLinecap="round"
                          />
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

      <NotificationDrawer
        isOpen={notificationOpen}
        onClose={() => setNotificationOpen(false)}
      >
        <TeacherNotificationCenterPanel
          variant="drawer"
          onClose={() => setNotificationOpen(false)}
        />
      </NotificationDrawer>
    </div>
  );
}
