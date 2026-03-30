import {
  AlertCircle,
  BookMarked,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  TrendingUp,
  UserCheck,
  Users,
  Zap,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import PulseScore from "../../../components/PulseScore";
import { useTeacherAssignments } from "../../../hooks/teacher/useTeacherAssignments";
import { useTeacherAttendance } from "../../../hooks/teacher/useTeacherAttendance";
import { useTeacherClasses } from "../../../hooks/teacher/useTeacherClasses";
import { useTeacherGrades } from "../../../hooks/teacher/useTeacherGrades";
import {
  useTeacherTimetable,
  type TimetableSlot,
} from "../../../hooks/teacher/useTeacherSchedule";
import { usePulseScore } from "../../../hooks/usePulseScore";
import type {
  Assignment,
  AttendanceRecord,
  ClassRecord,
  Grade,
} from "../../../types";

// ── Helpers ────────────────────────────────────────────────────────────────

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

// ── Component ──────────────────────────────────────────────────────────────

export default function Today() {
  const navigate = useNavigate();
  const { data: classesRaw, isLoading: loadingClasses } = useTeacherClasses();
  const { data: assignmentsRaw } = useTeacherAssignments();
  const { data: attendanceRaw } = useTeacherAttendance();
  const { data: gradesRaw } = useTeacherGrades();
  const { data: timetableRaw, isLoading: loadingTimetable } =
    useTeacherTimetable();
  const { data: pulseData } = usePulseScore();

  const classes = (classesRaw ?? []) as ClassRecord[];
  const assignments = (assignmentsRaw ?? []) as Assignment[];
  const attendance = (attendanceRaw ?? []) as AttendanceRecord[];
  const grades = (gradesRaw ?? []) as Grade[];
  const timetable = (timetableRaw ?? []) as TimetableSlot[];

  const todayName = DAYS[new Date().getDay()];
  const dateStr = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  // Personalized name from localStorage
  const userName = useMemo(() => {
    try {
      return (
        (JSON.parse(localStorage.getItem("user") || "{}") as { name?: string })
          .name || "Teacher"
      );
    } catch {
      return "Teacher";
    }
  }, []);

  // ── Computed stats ─────────────────────────────────────────────────────

  const stats = useMemo(() => {
    const pendingGrades = assignments.filter(
      (a) => a.status === "active",
    ).length;
    const overdueAssignments = assignments.filter((a) => {
      if (!a.due_date) return false;
      return new Date(a.due_date) < new Date() && a.status === "active";
    }).length;
    const todayAttendance = attendance.length;
    const presentCount = attendance.filter(
      (a) => a.status === "present",
    ).length;
    const attendanceRate =
      todayAttendance > 0
        ? Math.round((presentCount / todayAttendance) * 100)
        : 0;
    const totalStudentsInClasses = classes.reduce(
      (sum, c) =>
        sum + ((c as ClassRecord & { capacity?: number }).capacity ?? 0),
      0,
    );
    const avgGrade =
      grades.length > 0
        ? Math.round(
            grades
              .filter((g) => g.score != null)
              .reduce((s, g) => s + (g.score ?? 0), 0) /
              Math.max(grades.filter((g) => g.score != null).length, 1),
          )
        : 0;

    return {
      classCount: classes.length,
      totalStudents: totalStudentsInClasses,
      pendingGrades,
      overdueAssignments,
      todayAttendance,
      attendanceRate,
      avgGrade,
    };
  }, [classes, assignments, attendance, grades]);

  // ── Today's timetable ──────────────────────────────────────────────────

  const todaySlots = useMemo(() => {
    return timetable
      .filter((s) => s.day_of_week.toLowerCase() === todayName.toLowerCase())
      .sort((a, b) => a.period - b.period);
  }, [timetable, todayName]);

  // ── Quick actions ──────────────────────────────────────────────────────

  const quickActions = [
    {
      label: "Take Attendance",
      desc: "Mark today's attendance",
      icon: UserCheck,
      color: "bg-emerald-500",
      path: "/t/attendance/take-attendance",
    },
    {
      label: "Grade Submissions",
      desc: `${stats.pendingGrades} pending`,
      icon: CheckCircle2,
      color: "bg-indigo-500",
      path: "/t/gradebook/grade-entry",
    },
    {
      label: "View Timetable",
      desc: `${todaySlots.length} slots today`,
      icon: Clock,
      color: "bg-sky-500",
      path: "/t/my-classes/my-timetable",
    },
    {
      label: "At-Risk Students",
      desc: "Review flagged students",
      icon: AlertCircle,
      color: "bg-red-500",
      path: "/t/reports/at-risk",
    },
    {
      label: "Assignments",
      desc: `${stats.overdueAssignments > 0 ? stats.overdueAssignments + " overdue" : "All on track"}`,
      icon: FileText,
      color: "bg-violet-500",
      path: "/t/assignments/overview",
    },
    {
      label: "Messages",
      desc: "View inbox",
      icon: BookOpen,
      color: "bg-pink-500",
      path: "/t/messages/inbox",
    },
  ];

  // ── Stat cards config ──────────────────────────────────────────────────

  const statCards = [
    {
      label: "My Classes",
      value: stats.classCount,
      icon: BookMarked,
      accent: "bg-indigo-500",
      from: "from-indigo-50",
      onClick: () => navigate("/t/my-classes/overview"),
    },
    {
      label: "Total Students",
      value: stats.totalStudents,
      icon: Users,
      accent: "bg-emerald-500",
      from: "from-emerald-50",
      onClick: () => navigate("/t/students/roster"),
    },
    {
      label: "Attendance Rate",
      value: `${stats.attendanceRate}%`,
      icon: UserCheck,
      accent: "bg-sky-500",
      from: "from-sky-50",
      sub: `${stats.todayAttendance} records`,
      onClick: () => navigate("/t/attendance/take-attendance"),
    },
    {
      label: "Pending Grades",
      value: stats.pendingGrades,
      icon: TrendingUp,
      accent: "bg-amber-500",
      from: "from-amber-50",
      sub:
        stats.overdueAssignments > 0
          ? `${stats.overdueAssignments} overdue`
          : undefined,
      onClick: () => navigate("/t/gradebook/grade-entry"),
    },
    {
      label: "Avg Grade",
      value: stats.avgGrade > 0 ? `${stats.avgGrade}%` : "-",
      icon: TrendingUp,
      accent: "bg-violet-500",
      from: "from-violet-50",
      onClick: () => navigate("/t/gradebook/grade-entry"),
    },
    {
      label: "Assignments",
      value: assignments.length,
      icon: FileText,
      accent: "bg-rose-500",
      from: "from-rose-50",
      sub:
        stats.overdueAssignments > 0
          ? `${stats.overdueAssignments} overdue`
          : "All active",
      onClick: () => navigate("/t/assignments/overview"),
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-6xl mx-auto space-y-6">
        {/* ── Welcome banner ──────────────────────────────────────────── */}
        <div className="relative bg-linear-to-br from-indigo-600 via-violet-600 to-purple-700 rounded-2xl p-6 md:p-8 overflow-hidden text-white">
          <div className="absolute -bottom-8 -inset-e-8 w-40 h-40 bg-white/10 rounded-full" />
          <div className="absolute top-4 inset-e-4 w-20 h-20 bg-white/5 rounded-full" />
          <div className="relative z-10">
            <div className="flex items-center gap-2 mb-1">
              <Zap className="w-5 h-5 text-indigo-200" />
              <span className="text-xs font-bold text-indigo-200 uppercase tracking-wider">
                Teacher Command Center
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black">
              {greeting()}, {userName.split(" ")[0]}!
            </h1>
            <p className="text-indigo-200 text-sm mt-1">
              {dateStr} &middot; {todaySlots.length} class
              {todaySlots.length !== 1 ? "es" : ""} today &middot;{" "}
              {stats.pendingGrades} items need grading
            </p>
          </div>
        </div>

        {/* ── Stat tiles ──────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {statCards.map((stat, i) => {
            const Icon = stat.icon;
            return (
              <motion.button
                key={i}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.05 }}
                onClick={stat.onClick}
                className={`relative bg-linear-to-br ${stat.from} to-white border border-gray-100 rounded-2xl p-5 flex items-start gap-4 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 text-start w-full overflow-hidden cursor-pointer`}
              >
                <div
                  className={`w-12 h-12 ${stat.accent} rounded-2xl flex items-center justify-center shrink-0 shadow-sm`}
                >
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-2xl font-black text-gray-900 leading-none">
                    {stat.value}
                  </p>
                  <p className="text-xs text-gray-500 mt-1 font-medium">
                    {stat.label}
                  </p>
                  {"sub" in stat && stat.sub && (
                    <p className="text-xs text-gray-400 mt-0.5 truncate">
                      {stat.sub}
                    </p>
                  )}
                </div>
                <div
                  className={`absolute -bottom-4 -inset-e-4 w-20 h-20 ${stat.accent} rounded-full opacity-5`}
                />
              </motion.button>
            );
          })}
        </div>

        {/* ── Overdue alert ───────────────────────────────────────────── */}
        {stats.overdueAssignments > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-2xl px-5 py-4 flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-bold text-red-700">
                {stats.overdueAssignments} overdue assignment
                {stats.overdueAssignments > 1 ? "s" : ""} need grading
              </p>
              <p className="text-xs text-red-500">
                Students are waiting for their results
              </p>
            </div>
            <button
              onClick={() => navigate("/t/gradebook/grade-entry")}
              className="text-xs font-bold text-red-700 bg-red-100 px-3 py-1.5 rounded-xl hover:bg-red-200 transition-colors whitespace-nowrap cursor-pointer"
            >
              Grade Now
            </button>
          </div>
        )}

        {/* ── Three-column layout ─────────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Today's Timetable */}
          <div className="lg:col-span-1 bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-500" />
                Today's Schedule
              </h2>
              <button
                onClick={() => navigate("/t/my-classes/my-timetable")}
                className="text-xs text-indigo-600 font-semibold hover:underline cursor-pointer"
              >
                Full view
              </button>
            </div>
            {loadingTimetable ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-16 bg-gray-100 rounded-xl animate-pulse"
                  />
                ))}
              </div>
            ) : todaySlots.length === 0 ? (
              <div className="text-center py-10">
                <Calendar className="w-8 h-8 text-gray-200 mx-auto mb-2" />
                <p className="text-sm text-gray-400">
                  No classes scheduled today
                </p>
                <p className="text-xs text-gray-300 mt-0.5">
                  Enjoy your free day!
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {todaySlots.map((slot, i) => (
                  <motion.div
                    key={slot.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 border border-gray-100 hover:bg-indigo-50 hover:border-indigo-100 transition-colors"
                  >
                    <div className="w-10 h-10 bg-indigo-100 rounded-xl flex flex-col items-center justify-center shrink-0">
                      <span className="text-[10px] font-bold text-indigo-600 leading-none">
                        P{slot.period}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">
                        Period {slot.period}
                      </p>
                      <p className="text-xs text-gray-500">
                        {slot.start_time} - {slot.end_time}
                        {slot.room ? ` · ${slot.room}` : ""}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Actions */}
          <div className="lg:col-span-1 bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2 mb-4">
              <Zap className="w-4 h-4 text-amber-500" />
              Quick Actions
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              {quickActions.map((action, i) => {
                const Icon = action.icon;
                return (
                  <button
                    key={i}
                    onClick={() => navigate(action.path)}
                    className="flex flex-col gap-2 p-3.5 rounded-xl border border-gray-100 hover:border-indigo-200 hover:shadow-md transition-all text-start cursor-pointer"
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center ${action.color}`}
                    >
                      <Icon className="w-4 h-4 text-white" />
                    </div>
                    <p className="text-xs font-semibold text-gray-900 leading-tight">
                      {action.label}
                    </p>
                    <p className="text-[10px] text-gray-400">{action.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* School Pulse + Classes */}
          <div className="lg:col-span-1 space-y-5">
            {/* Pulse Score */}
            {pulseData && <PulseScore data={pulseData} compact />}

            {/* My Classes */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2">
                  <BookMarked className="w-4 h-4 text-violet-500" />
                  My Classes
                </h2>
                <button
                  onClick={() => navigate("/t/my-classes/overview")}
                  className="text-xs text-indigo-600 font-semibold hover:underline cursor-pointer"
                >
                  View all
                </button>
              </div>
              {loadingClasses ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-14 bg-gray-100 rounded-xl animate-pulse"
                    />
                  ))}
                </div>
              ) : classes.length === 0 ? (
                <div className="text-center py-6">
                  <BookMarked className="w-6 h-6 text-gray-200 mx-auto mb-1.5" />
                  <p className="text-xs text-gray-400">No classes assigned</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {classes.slice(0, 5).map((cls) => (
                    <button
                      key={cls.id}
                      onClick={() => navigate(`/t/my-classes/overview`)}
                      className="w-full flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-100 hover:bg-indigo-50 hover:border-indigo-100 transition-colors text-start cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">
                          {cls.course_name ?? "Class"}
                        </p>
                        <p className="text-xs text-gray-500">
                          {cls.room ?? "No room"}
                          {(cls as ClassRecord & { capacity?: number }).capacity
                            ? ` · ${(cls as ClassRecord & { capacity?: number }).capacity} students`
                            : ""}
                        </p>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          cls.status === "active"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {cls.status}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
