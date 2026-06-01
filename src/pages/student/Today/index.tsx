import {
  AlertTriangle,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FileCheck,
  FlameKindling,
  GraduationCap,
  MessageSquare,
  TrendingUp,
  Zap,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import PulseScore from "../../../components/PulseScore";
import {
  isStudentAssignmentCompleted,
  useStudentAssignments,
} from "../../../hooks/student/useStudentAssignments";
import { useStudentAttendance } from "../../../hooks/student/useStudentAttendance";
import { useStudentExams } from "../../../hooks/student/useStudentExams";
import { useStudentGrades } from "../../../hooks/student/useStudentGrades";
import { useStudentMessages } from "../../../hooks/student/useStudentMessages";
import { useStudentSchedule } from "../../../hooks/student/useStudentSchedule";
import { usePulseScore } from "../../../hooks/usePulseScore";

// â”€â”€ helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000);
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

// â”€â”€ stat card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface StatTileProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  from: string;
  accent: string;
  to: string;
  sub?: string;
}

function StatTile({
  label,
  value,
  icon,
  from,
  accent,
  to,
  sub,
}: StatTileProps) {
  const navigate = useNavigate();
  return (
    <button
      onClick={() => navigate(to)}
      className={`min-w-[148px] flex-1 bg-linear-to-br ${from} to-white border border-gray-100 rounded-2xl px-3 py-2 flex items-center gap-2 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 text-start overflow-hidden shadow-sm`}
    >
      <div
        className={`w-9 h-9 ${accent} rounded-xl flex items-center justify-center shrink-0 shadow-sm`}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-gray-400">
          {label}
        </p>
        <p className="text-lg font-bold leading-tight text-gray-900">
          {value}
        </p>
        {sub ? (
          <p className="truncate text-xs text-gray-500 mt-0.5">{sub}</p>
        ) : null}
      </div>
    </button>
  );
}

// â”€â”€ timeline item â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface TimelineItemProps {
  icon: React.ReactNode;
  dotColor: string;
  title: string;
  sub: string;
  tag: string;
  tagColor: string;
  onClick?: () => void;
}

function TimelineItem({
  icon,
  dotColor,
  title,
  sub,
  tag,
  tagColor,
  onClick,
}: TimelineItemProps) {
  return (
    <button
      onClick={onClick}
      className="flex items-start gap-3 p-3.5 bg-white border border-gray-100 rounded-2xl hover:shadow-sm hover:border-gray-200 transition-all duration-150 text-start w-full"
    >
      <div
        className={`w-9 h-9 ${dotColor} rounded-xl flex items-center justify-center shrink-0`}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-gray-900 truncate">{title}</p>
        <p className="text-xs text-gray-400 truncate mt-0.5">{sub}</p>
      </div>
      <span
        className={`text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap shrink-0 ${tagColor}`}
      >
        {tag}
      </span>
    </button>
  );
}

// â”€â”€ overview (today) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export default function Today() {
  const navigate = useNavigate();
  const { data: assignments } = useStudentAssignments();
  const { data: gradesRaw } = useStudentGrades();
  const { data: exams } = useStudentExams();
  const { data: messages } = useStudentMessages();
  const { data: scheduleRaw } = useStudentSchedule();
  const { data: attendanceData } = useStudentAttendance();
  const { data: pulseData } = usePulseScore();

  const assignments_list = assignments ?? [];
  const grades_list = gradesRaw ?? [];
  const exams_list = exams ?? [];
  const messages_list = messages ?? [];
  const schedule_list = scheduleRaw ?? [];

  const DAYS = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  const todayName = DAYS[new Date().getDay()];

  const stats = useMemo(() => {
    const pending = assignments_list.filter(
      (a) => !isStudentAssignmentCompleted(a),
    ).length;
    const overdue = assignments_list.filter((a) => {
      if (!a.due_date) return false;
      return new Date(a.due_date) < new Date() && !isStudentAssignmentCompleted(a);
    }).length;
    const avgScore = grades_list.length
      ? Math.round(
          grades_list
            .filter((g) => g.score !== null)
            .reduce((s, g) => s + (g.score ?? 0), 0) /
            grades_list.filter((g) => g.score !== null).length,
        )
      : 0;
    const unread = messages_list.filter((m) => !m.is_read).length;
    const todayClasses = schedule_list.filter((s) => {
      return s.day_of_week.toLowerCase() === todayName.toLowerCase();
    }).length;
    const rate = attendanceData?.summary?.rate ?? 0;

    return { pending, overdue, avgScore, unread, todayClasses, rate };
  }, [
    assignments_list,
    grades_list,
    messages_list,
    schedule_list,
    attendanceData,
    todayName,
  ]);

  /* upcoming deadlines from assignments + exams combined */
  type Deadline = {
    id: string;
    title: string;
    daysLeft: number | null;
    type: "assignment" | "exam";
  };
  const upcomingDeadlines: Deadline[] = useMemo(() => {
    const aList: Deadline[] = assignments_list
      .filter((a) => !isStudentAssignmentCompleted(a))
      .map((a) => ({
        id: a.id,
        title: a.title,
        daysLeft: daysUntil(a.due_date),
        type: "assignment" as const,
      }));
    const eList: Deadline[] = exams_list
      .filter((e) => {
        const d = daysUntil(e.date);
        return d !== null && d >= 0 && d <= 14;
      })
      .map((e) => ({
        id: e.id,
        title: e.title,
        daysLeft: daysUntil(e.date),
        type: "exam" as const,
      }));
    return [...aList, ...eList]
      .filter((d) => d.daysLeft !== null && d.daysLeft >= 0)
      .sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99))
      .slice(0, 5);
  }, [assignments_list, exams_list]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Welcome banner */}
        <div className="relative bg-linear-to-br from-indigo-600 to-violet-600 rounded-2xl p-6 overflow-hidden text-white">
          <div className="relative z-10">
            <div className="flex items-center gap-2 mb-1">
              <FlameKindling className="w-5 h-5 text-indigo-200" />
              <span className="text-xs font-bold text-indigo-200 uppercase tracking-wider">
                Student Dashboard
              </span>
            </div>
            <h1 className="text-2xl font-black">{greeting()}, Student! 👋</h1>
            <p className="text-sm text-indigo-200 mt-1">
              You have {stats.pending} pending assignments and{" "}
              {stats.todayClasses} classes today.
            </p>
          </div>
          <div className="absolute -bottom-6 -inset-e-6 w-32 h-32 bg-white/10 rounded-full" />
          <div className="absolute top-3 inset-e-3 w-16 h-16 bg-white/5 rounded-full" />
        </div>

        {/* Stats grid */}
        <div className="flex flex-wrap gap-3">
          <StatTile
            label="Pending Assignments"
            value={stats.pending}
            icon={<BookOpen className="w-6 h-6 text-white" />}
            from="from-sky-50"
            accent="bg-sky-500"
            to="/s/assignments/my-assignments"
            sub={
              stats.overdue > 0 ? `${stats.overdue} overdue` : "All on track"
            }
          />
          <StatTile
            label="Avg Grade"
            value={stats.avgScore > 0 ? `${stats.avgScore}%` : "â€”"}
            icon={<TrendingUp className="w-6 h-6 text-white" />}
            from="from-indigo-50"
            accent="bg-indigo-500"
            to="/s/grades/my-grades"
            sub={
              grades_list.length > 0
                ? `Across ${grades_list.length} courses`
                : "No grades yet"
            }
          />
          <StatTile
            label="Today's Classes"
            value={stats.todayClasses}
            icon={<Calendar className="w-6 h-6 text-white" />}
            from="from-violet-50"
            accent="bg-violet-500"
            to="/s/timetable/week-view"
            sub={todayName}
          />
          <StatTile
            label="Attendance Rate"
            value={`${stats.rate}%`}
            icon={<CheckCircle2 className="w-6 h-6 text-white" />}
            from="from-emerald-50"
            accent="bg-emerald-500"
            to="/s/attendance/my-attendance"
            sub={stats.rate >= 80 ? "Good standing" : "Needs attention"}
          />
          <StatTile
            label="Unread Messages"
            value={stats.unread}
            icon={<MessageSquare className="w-6 h-6 text-white" />}
            from="from-rose-50"
            accent="bg-rose-500"
            to="/s/messages/inbox"
          />
          <StatTile
            label="Upcoming Exams"
            value={
              exams_list.filter((e) => {
                const d = daysUntil(e.date);
                return d !== null && d >= 0 && d <= 30;
              }).length
            }
            icon={<FileCheck className="w-6 h-6 text-white" />}
            from="from-amber-50"
            accent="bg-amber-500"
            to="/s/exams/schedule"
            sub="Next 30 days"
          />
        </div>

        {/* Overdue alert */}
        {stats.overdue > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-2xl px-5 py-4 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-red-500 shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-bold text-red-700">
                {stats.overdue} overdue assignment{stats.overdue > 1 ? "s" : ""}
              </p>
              <p className="text-xs text-red-500">
                Submit immediately to avoid late penalties
              </p>
            </div>
            <button
              onClick={() => navigate("/s/assignments/submit")}
              className="text-xs font-bold text-red-700 bg-red-100 px-3 py-1.5 rounded-xl hover:bg-red-200 transition-colors whitespace-nowrap"
            >
              Submit Now
            </button>
          </div>
        )}

        {/* Upcoming deadlines timeline */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-gray-700 flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-500" />
              Upcoming Deadlines
            </h2>
          </div>
          {upcomingDeadlines.length === 0 ? (
            <div className="text-center py-10 bg-white rounded-2xl border border-gray-100">
              <Award className="w-8 h-8 text-gray-200 mx-auto mb-2" />
              <p className="text-sm text-gray-400">No deadlines this week</p>
            </div>
          ) : (
            <div className="space-y-2">
              {upcomingDeadlines.map((d) => (
                <TimelineItem
                  key={d.id}
                  icon={
                    d.type === "exam" ? (
                      <FileCheck className="w-4 h-4 text-white" />
                    ) : (
                      <BookOpen className="w-4 h-4 text-white" />
                    )
                  }
                  dotColor={d.type === "exam" ? "bg-red-500" : "bg-sky-500"}
                  title={d.title}
                  sub={d.type === "exam" ? "Exam" : "Assignment"}
                  tag={
                    d.daysLeft === 0
                      ? "Today"
                      : d.daysLeft === 1
                        ? "Tomorrow"
                        : `${d.daysLeft}d left`
                  }
                  tagColor={
                    d.daysLeft === 0
                      ? "bg-red-50 text-red-700"
                      : (d.daysLeft ?? 99) <= 2
                        ? "bg-amber-50 text-amber-700"
                        : "bg-sky-50 text-sky-700"
                  }
                  onClick={() =>
                    navigate(
                      d.type === "exam"
                        ? "/s/exams/schedule"
                        : "/s/assignments/my-assignments",
                    )
                  }
                />
              ))}
            </div>
          )}
        </div>

        {/* School Pulse */}
        {pulseData && <PulseScore data={pulseData} compact />}

        {/* Quick actions */}
        <div>
          <h2 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-indigo-500" />
            Quick Access
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              {
                label: "My Grades",
                icon: <TrendingUp className="w-4 h-4" />,
                from: "from-indigo-50",
                accent: "bg-indigo-500",
                to: "/s/grades/my-grades",
              },
              {
                label: "Timetable",
                icon: <Clock className="w-4 h-4" />,
                from: "from-violet-50",
                accent: "bg-violet-500",
                to: "/s/timetable/week-view",
              },
              {
                label: "Assignments",
                icon: <BookOpen className="w-4 h-4" />,
                from: "from-sky-50",
                accent: "bg-sky-500",
                to: "/s/assignments/my-assignments",
              },
              {
                label: "Exams",
                icon: <FileCheck className="w-4 h-4" />,
                from: "from-red-50",
                accent: "bg-red-500",
                to: "/s/exams/schedule",
              },
            ].map((qa) => (
              <button
                key={qa.label}
                onClick={() => navigate(qa.to)}
                className={`bg-linear-to-br ${qa.from} to-white border border-gray-100 rounded-2xl p-4 flex flex-col items-center gap-2.5 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 text-center`}
              >
                <div
                  className={`w-10 h-10 ${qa.accent} rounded-xl flex items-center justify-center text-white shadow-sm`}
                >
                  {qa.icon}
                </div>
                <span className="text-xs font-semibold text-gray-600">
                  {qa.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
