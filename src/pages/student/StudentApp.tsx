import {
  BarChart2,
  Bell,
  BookMarked,
  BookOpen,
  Bot,
  Briefcase,
  Calendar,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Clock,
  Compass,
  Edit3,
  FileCheck,
  Flag,
  FolderOpen,
  Grid,
  Headphones,
  Heart,
  History,
  LogOut,
  Megaphone,
  MessageCircle,
  MessageSquare,
  PersonStanding,
  Plus,
  PlusCircle,
  Settings,
  ShoppingBag,
  Target,
  TrendingUp,
  Trophy,
  User,
  UserCheck,
  Users,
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
import apiClient from "../../lib/api-client";
import { applyAppearanceVars } from "../admin-school/SettingsPage/Appearance";
import StudentAITutor from "./AITutor";
import StudentAnnouncements from "./Announcements";
import StudentAssignments from "./Assignments";
import StudentAttendance from "./Attendance";
import StudentCareer from "./Career";
import StudentCollaborate from "./Collaborate";
import StudentContent from "./Content";
import StudentDiscussions from "./Discussions";
import StudentExams from "./Exams";
import StudentGoals from "./Goals";
import StudentGrades from "./Grades";
import StudentLibrary from "./Library";
import StudentMessages from "./Messages";
import StudentMyCourses from "./MyCourses";
import StudentPortfolio from "./Portfolio";
import StudentProfile from "./Profile";
import StudentQuizzes from "./Quizzes";
import StudentStandards from "./Standards";
import StudentSupport from "./Support";
import StudentTimetable from "./Timetable";
import StudentToday from "./Today";
import StudentVirtualClass from "./VirtualClass";

const studentPageToPathMap: Record<string, string> = {
  Today: "today",
  "My Courses": "my-courses",
  Assignments: "assignments",
  Grades: "grades",
  Attendance: "attendance",
  Timetable: "timetable",
  Exams: "exams",
  Messages: "messages",
  Announcements: "announcements",
  Library: "library",
  Profile: "profile",
  Support: "support",
  "AI Tutor": "ai-tutor",
  Discussions: "discussions",
  Content: "content",
  Portfolio: "portfolio",
  Standards: "standards",
  Quizzes: "quizzes",
  Career: "career",
  Goals: "goals",
  Collaborate: "collaborate",
  "Virtual Class": "virtual-class",
};

export const studentHeaderButtonsConfig: Record<
  string,
  { icon: React.ElementType; label: string; key: string }[]
> = {
  Today: [
    { icon: CalendarDays, label: "Command Center", key: "command-center" },
  ],
  "My Courses": [
    { icon: BookOpen, label: "Enrolled", key: "enrolled" },
    { icon: FileCheck, label: "Course Detail", key: "course-detail" },
  ],
  Assignments: [
    { icon: ClipboardList, label: "My Assignments", key: "my-assignments" },
    { icon: BookMarked, label: "Submit", key: "submit" },
  ],
  Grades: [
    { icon: BarChart2, label: "My Grades", key: "my-grades" },
    { icon: FileCheck, label: "Transcript", key: "transcript" },
  ],
  Attendance: [
    { icon: UserCheck, label: "My Attendance", key: "my-attendance" },
    { icon: Calendar, label: "History", key: "history" },
  ],
  Timetable: [
    { icon: Calendar, label: "Week View", key: "week-view" },
    { icon: BookOpen, label: "Class Schedule", key: "class-schedule" },
  ],
  Exams: [
    { icon: Calendar, label: "Schedule", key: "schedule" },
    { icon: BarChart2, label: "Results", key: "results" },
  ],
  Messages: [
    { icon: MessageSquare, label: "Inbox", key: "inbox" },
    { icon: BookMarked, label: "Compose", key: "compose" },
  ],
  Announcements: [{ icon: Megaphone, label: "Feed", key: "feed" }],
  Library: [
    { icon: BookOpen, label: "Books", key: "books" },
    { icon: BookMarked, label: "Borrowed", key: "borrowed" },
  ],
  Profile: [
    { icon: User, label: "My Profile", key: "my-profile" },
    { icon: Settings, label: "Preferences", key: "preferences" },
  ],
  Support: [
    { icon: Headphones, label: "Help Center", key: "help-center" },
    { icon: MessageSquare, label: "Submit Ticket", key: "submit-ticket" },
  ],
  "AI Tutor": [
    { icon: Bot, label: "Chat", key: "chat" },
    { icon: History, label: "History", key: "history" },
  ],
  Discussions: [
    { icon: MessageCircle, label: "All Discussions", key: "all" },
    { icon: Edit3, label: "My Posts", key: "my-posts" },
  ],
  Content: [
    { icon: FolderOpen, label: "Browse", key: "browse" },
    { icon: Clock, label: "Recent", key: "recent" },
  ],
  Portfolio: [
    { icon: Briefcase, label: "My Work", key: "my-work" },
    { icon: PlusCircle, label: "Add Item", key: "add" },
  ],
  Standards: [{ icon: Target, label: "Mastery", key: "mastery" }],
  Quizzes: [
    { icon: CheckSquare, label: "Available", key: "available" },
    { icon: BarChart2, label: "Results", key: "results" },
  ],
  Career: [
    { icon: Compass, label: "Explore", key: "explore" },
    { icon: TrendingUp, label: "Tracker", key: "tracker" },
  ],
  Goals: [
    { icon: Target, label: "My Goals", key: "my-goals" },
    { icon: BarChart2, label: "Progress", key: "progress" },
  ],
  Collaborate: [
    { icon: Users, label: "Groups", key: "groups" },
    { icon: CheckSquare, label: "Tasks", key: "tasks" },
  ],
  "Virtual Class": [{ icon: Video, label: "Sessions", key: "sessions" }],
};

const sidebarItems = [
  { icon: CalendarDays, label: "Today", color: "text-sky-400" },
  { icon: BookOpen, label: "My Courses", color: "text-indigo-400" },
  { icon: ClipboardList, label: "Assignments", color: "text-orange-400" },
  { icon: BarChart2, label: "Grades", color: "text-yellow-400" },
  { icon: UserCheck, label: "Attendance", color: "text-green-400" },
  { icon: Calendar, label: "Timetable", color: "text-purple-400" },
  { icon: FileCheck, label: "Exams", color: "text-red-400" },
  { icon: MessageSquare, label: "Messages", color: "text-blue-400" },
  { icon: Megaphone, label: "Announcements", color: "text-pink-400" },
  { icon: BookMarked, label: "Library", color: "text-teal-400" },
  { icon: User, label: "Profile", color: "text-gray-400" },
  { icon: Headphones, label: "Support", color: "text-lime-400" },
  { icon: Bot, label: "AI Tutor", color: "text-violet-400" },
  { icon: MessageCircle, label: "Discussions", color: "text-cyan-400" },
  { icon: FolderOpen, label: "Content", color: "text-amber-400" },
  { icon: Briefcase, label: "Portfolio", color: "text-rose-400" },
  { icon: Target, label: "Standards", color: "text-emerald-400" },
  { icon: CheckSquare, label: "Quizzes", color: "text-blue-400" },
  { icon: Compass, label: "Career", color: "text-orange-400" },
  { icon: Flag, label: "Goals", color: "text-pink-400" },
  { icon: Users, label: "Collaborate", color: "text-indigo-400" },
  { icon: Video, label: "Virtual Class", color: "text-red-400" },
];

export default function StudentApp() {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [showBottomIcons, setShowBottomIcons] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiClient
      .get("/settings/appearance")
      .then((res) => {
        if (res.data?.data) applyAppearanceVars(res.data.data);
      })
      .catch(() => {});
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

  const storedUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  }, []);
  const userName: string = storedUser.name || storedUser.email || "Student";
  const userInitials = userName
    .split(" ")
    .map((w: string) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const activePage = useMemo(() => {
    const segment = location.pathname.split("/").filter(Boolean)[1];
    const entry = Object.entries(studentPageToPathMap).find(
      ([, p]) => p === segment,
    );
    return entry?.[0] || "Today";
  }, [location.pathname]);

  const activeSubPage = useMemo(() => {
    const parts = location.pathname.split("/").filter(Boolean);
    if (parts.length > 2) {
      const btn = studentHeaderButtonsConfig[activePage]?.find(
        (b) => b.key === parts[2],
      );
      if (btn) return btn.label;
    }
    return studentHeaderButtonsConfig[activePage]?.[0]?.label || "";
  }, [location.pathname, activePage]);

  const handlePageChange = (label: string) => {
    const path = studentPageToPathMap[label];
    const firstKey = studentHeaderButtonsConfig[label]?.[0]?.key || "";
    navigate(`/s/${path}/${firstKey}`);
  };

  const handleSubPageChange = (key: string) => {
    navigate(`/s/${studentPageToPathMap[activePage]}/${key}`);
  };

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
          <nav
            className="flex rounded-xl md:rounded-2xl text-white/70 overflow-x-auto no-scrollbar shadow-sm w-fit shrink-0"
            role="tablist"
            style={{
              backgroundColor: "var(--app-subnav-bg, #1e3a5f)",
              color: "var(--app-subnav-text, #FFFFFF)",
            }}
          >
            {studentHeaderButtonsConfig[activePage]?.map((btn, idx) => {
              const isActive =
                activeSubPage === btn.label || (!activeSubPage && idx === 0);
              return (
                <button
                  key={idx}
                  onClick={() => handleSubPageChange(btn.key)}
                  role="tab"
                  aria-selected={isActive}
                  className={`btn-magnetic flex items-center gap-0.5 sm:gap-1 md:gap-1.5 px-1.5 sm:px-2 md:px-2.5 xl:px-3 py-1 sm:py-1.5 md:py-2 whitespace-nowrap text-white font-medium cursor-pointer ${
                    isActive ? "bg-white/20 shadow-inner rounded-md" : "hover:bg-white/10"
                  }`}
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

          {/* Right: Bell + Profile */}
          <div className="flex items-center gap-2 sm:gap-3 xl:gap-4 shrink-0">
            <button
              onClick={() => setNotificationOpen(true)}
              aria-label="Open notifications"
              className="relative text-gray-500 hover:text-gray-700 cursor-pointer"
            >
              <Bell className="w-4 h-4 xl:w-5 xl:h-5" aria-hidden="true" />
              <span className="absolute -top-0.5 -inset-e-0.5 w-1.5 h-1.5 xl:w-2 xl:h-2 bg-red-500 rounded-full border-2 border-[#F4F5F7]" />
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
                  style={{ backgroundColor: "var(--app-primary, #0EA5E9)" }}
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
                      {storedUser.email || ""}
                    </p>
                    <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-medium rounded-full bg-sky-50 text-sky-600">
                      Student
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
                      localStorage.removeItem("auth_token");
                      localStorage.removeItem("user");
                      navigate("/login");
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
            id="student-main"
            className="flex-1 flex flex-col relative min-w-0 min-h-0"
          >
            <Routes>
              <Route path="/s/today/*" element={<StudentToday />} />
              <Route path="/s/my-courses/*" element={<StudentMyCourses />} />
              <Route path="/s/assignments/*" element={<StudentAssignments />} />
              <Route path="/s/grades/*" element={<StudentGrades />} />
              <Route path="/s/attendance/*" element={<StudentAttendance />} />
              <Route path="/s/timetable/*" element={<StudentTimetable />} />
              <Route path="/s/exams/*" element={<StudentExams />} />
              <Route path="/s/messages/*" element={<StudentMessages />} />
              <Route
                path="/s/announcements/*"
                element={<StudentAnnouncements />}
              />
              <Route path="/s/library/*" element={<StudentLibrary />} />
              <Route path="/s/profile/*" element={<StudentProfile />} />
              <Route path="/s/support/*" element={<StudentSupport />} />
              <Route path="/s/ai-tutor/*" element={<StudentAITutor />} />
              <Route path="/s/discussions/*" element={<StudentDiscussions />} />
              <Route path="/s/content/*" element={<StudentContent />} />
              <Route path="/s/portfolio/*" element={<StudentPortfolio />} />
              <Route path="/s/standards/*" element={<StudentStandards />} />
              <Route path="/s/quizzes/*" element={<StudentQuizzes />} />
              <Route path="/s/career/*" element={<StudentCareer />} />
              <Route path="/s/goals/*" element={<StudentGoals />} />
              <Route path="/s/collaborate/*" element={<StudentCollaborate />} />
              <Route
                path="/s/virtual-class/*"
                element={<StudentVirtualClass />}
              />
              <Route
                path="*"
                element={<Navigate to="/s/today/command-center" replace />}
              />
            </Routes>
          </main>

          {/* Bottom bar */}
          <div className="ps-1 md:ps-2 pe-2 md:pe-3 pb-1 md:pb-1.5 pt-2 md:pt-4 shrink-0 z-20">
            <div
              className="rounded-xl md:rounded-2xl shadow-sm px-1.5 py-1 md:px-2 md:py-1 xl:px-3 xl:py-1.5 flex flex-row items-center justify-between gap-2 md:gap-3 w-full"
              style={{
                backgroundColor: "var(--app-footer-bg, #FFFFFF)",
                color: "var(--app-footer-text, #6B7280)",
              }}
            >
              <div className="flex items-center gap-1.5 md:gap-3 xl:gap-6 overflow-x-auto no-scrollbar max-w-[60%] md:max-w-none">
                {/* Quick actions toggle */}
                <button
                  onClick={() => setShowBottomIcons(!showBottomIcons)}
                  aria-label={
                    showBottomIcons
                      ? "Hide quick actions"
                      : "Show quick actions"
                  }
                  aria-expanded={showBottomIcons}
                  className="btn-magnetic w-7 h-7 md:w-8 md:h-8 xl:w-9 xl:h-9 rounded-md md:rounded-lg flex items-center justify-center text-white shadow-md glow-primary shrink-0 cursor-pointer"
                  style={{ backgroundColor: "var(--app-primary, #0EA5E9)" }}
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

                {/* Expandable quick-action icons */}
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
              <button
                className="btn-magnetic text-white px-2.5 py-1 md:px-4 md:py-1.5 xl:px-6 xl:py-2 rounded-md md:rounded-lg xl:rounded-xl font-semibold text-[10px] md:text-xs xl:text-sm shadow-md glow-primary whitespace-nowrap shrink-0 uppercase tracking-widest cursor-pointer"
                style={{ backgroundColor: "var(--app-primary, #0EA5E9)" }}
              >
                {activePage}
              </button>
            </div>
          </div>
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
                  backgroundColor: "var(--app-sidebar-accent, #0c4a6e)",
                }}
              />
            </div>

            {/* Glass sidebar */}
            <div
              className="flex flex-col items-center py-1 md:py-1.5 lg:py-2 glass-panel w-14 sm:w-16 md:w-18 lg:w-20 xl:w-24 rounded-ss-2xl md:rounded-ss-3xl xl:rounded-ss-[2.5rem] overflow-hidden flex-1 z-20"
              style={{ color: "var(--app-sidebar-text, #6B7280)" }}
            >
              <nav
                aria-label="Student navigation"
                className="flex flex-col flex-1 w-full px-1 sm:px-1.5 md:px-2 xl:px-3 min-h-0"
              >
                {sidebarItems.map((item, i, arr) => {
                  const isActive = activePage === item.label;
                  return (
                    <div
                      key={i}
                      className="flex flex-col items-center flex-1 min-h-0"
                    >
                      <button
                        onClick={() => handlePageChange(item.label)}
                        aria-current={isActive ? "page" : undefined}
                        className={`btn-magnetic flex flex-col items-center justify-center gap-0 md:gap-0.5 flex-1 w-full px-0.5 md:px-0 rounded-md md:rounded-lg xl:rounded-xl cursor-pointer py-0.5 ${
                          isActive ? "text-white glow-primary" : "hover:bg-slate-100/40"
                        }`}
                        style={
                          isActive
                            ? { backgroundColor: "var(--app-primary, #0EA5E9)" }
                            : undefined
                        }
                      >
                        <div className={`${isActive ? "text-white" : item.color} drop-shadow-sm`}>
                          <item.icon
                            className="w-4 h-4 md:w-5 md:h-5 xl:w-6 xl:h-6"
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
                            stroke="#BAE6FD"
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
      />
    </div>
  );
}
