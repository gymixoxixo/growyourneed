import {
  AlertCircle,
  BookMarked,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  type LucideIcon,
  TrendingUp,
  UserCheck,
  Users,
  Zap,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import PulseScore from "../../../components/PulseScore";
import { type SummaryChipItem, SummaryChipStrip } from "../../../components/SummaryChipStrip";
import { useTeacherAssignments } from "../../../hooks/teacher/useTeacherAssignments";
import { useTeacherAttendance } from "../../../hooks/teacher/useTeacherAttendance";
import { useTeacherClasses } from "../../../hooks/teacher/useTeacherClasses";
import { useTeacherGrades } from "../../../hooks/teacher/useTeacherGrades";
import { useTeacherProfile } from "../../../hooks/teacher/useTeacherProfile";
import { type TimetableSlot, useTeacherTimetable } from "../../../hooks/teacher/useTeacherSchedule";
import { usePulseScore } from "../../../hooks/usePulseScore";
import type { Assignment, AttendanceRecord, ClassRecord, Grade } from "../../../types";

type TeacherTodayStats = {
  attendanceRate: number;
  avgGrade: number;
  classCount: number;
  overdueAssignments: number;
  pendingGrades: number;
  todayAttendance: number;
  totalStudents: number;
};

type QuickAction = {
  color: string;
  desc: string;
  icon: LucideIcon;
  label: string;
  path: string;
};

type SummaryItemOptions = {
  color: "amber" | "emerald" | "indigo" | "rose" | "sky" | "violet";
  icon: LucideIcon;
  key: string;
  label: string;
  onClick: () => void;
  value: SummaryChipItem["value"];
};

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
const SCHEDULE_SKELETON_KEYS = ["schedule-one", "schedule-two", "schedule-three"] as const;
const CLASS_SKELETON_KEYS = ["class-one", "class-two", "class-three"] as const;

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function todayName(): string {
  return DAYS[new Date().getDay()];
}

function todayDateLabel(): string {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function firstName(profile: { email?: string | null; name?: string | null } | undefined) {
  const displayName = profile?.name || profile?.email || "Teacher";
  return displayName.trim().split(/\s+/)[0] || "Teacher";
}

function calculateStats(
  assignments: Assignment[],
  attendance: AttendanceRecord[],
  classes: ClassRecord[],
  grades: Grade[],
): TeacherTodayStats {
  const pendingGrades = assignments.reduce(
    (sum, assignment) => sum + (assignment.pending_review_count ?? 0),
    0,
  );
  const overdueAssignments = assignments.filter(isOverdueAssignment).length;
  const presentCount = attendance.filter((record) => record.status === "present").length;
  const scoredGrades = grades.filter((grade) => grade.score != null);
  const scoreTotal = scoredGrades.reduce((sum, grade) => sum + (grade.score ?? 0), 0);

  return {
    attendanceRate:
      attendance.length > 0 ? Math.round((presentCount / attendance.length) * 100) : 0,
    avgGrade: scoredGrades.length > 0 ? Math.round(scoreTotal / scoredGrades.length) : 0,
    classCount: classes.length,
    overdueAssignments,
    pendingGrades,
    todayAttendance: attendance.length,
    totalStudents: classes.reduce((sum, classRecord) => sum + (classRecord.capacity ?? 0), 0),
  };
}

function isOverdueAssignment(assignment: Assignment) {
  if (!assignment.due_date) return false;
  return new Date(assignment.due_date) < new Date() && assignment.status === "active";
}

function todayTimetableSlots(timetable: TimetableSlot[], dayName: string): TimetableSlot[] {
  return timetable
    .filter((slot) => slot.day_of_week.toLowerCase() === dayName.toLowerCase())
    .sort((a, b) => a.period - b.period);
}

function buildQuickActions(stats: TeacherTodayStats, todaySlotCount: number): QuickAction[] {
  return [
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
      path: "/t/assignments/submissions",
    },
    {
      label: "View Timetable",
      desc: `${todaySlotCount} slots today`,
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
      desc: stats.overdueAssignments > 0 ? `${stats.overdueAssignments} overdue` : "All on track",
      icon: FileText,
      color: "bg-violet-500",
      path: "/t/assignments/all-assignments",
    },
    {
      label: "Messages",
      desc: "View inbox",
      icon: BookOpen,
      color: "bg-pink-500",
      path: "/t/messages/inbox",
    },
  ];
}

function buildSummaryItems(
  assignmentsCount: number,
  navigate: ReturnType<typeof useNavigate>,
  stats: TeacherTodayStats,
): SummaryChipItem[] {
  return [
    summaryItem({
      color: "indigo",
      icon: BookMarked,
      key: "classes",
      label: "My Classes",
      onClick: () => navigate("/t/my-classes/all-classes"),
      value: stats.classCount,
    }),
    summaryItem({
      color: "emerald",
      icon: Users,
      key: "students",
      label: "Total Students",
      onClick: () => navigate("/t/reports/student-progress"),
      value: stats.totalStudents,
    }),
    {
      ...summaryItem({
        color: "sky",
        icon: UserCheck,
        key: "attendance",
        label: "Attendance Rate",
        onClick: () => navigate("/t/attendance/take-attendance"),
        value: `${stats.attendanceRate}%`,
      }),
      meta: `${stats.todayAttendance} records`,
    },
    {
      ...summaryItem({
        color: "amber",
        icon: TrendingUp,
        key: "pending",
        label: "Pending Grades",
        onClick: () => navigate("/t/assignments/submissions"),
        value: stats.pendingGrades,
      }),
      meta: stats.overdueAssignments > 0 ? `${stats.overdueAssignments} overdue` : undefined,
    },
    summaryItem({
      color: "violet",
      icon: TrendingUp,
      key: "avg-grade",
      label: "Avg Grade",
      onClick: () => navigate("/t/gradebook/grade-entry"),
      value: stats.avgGrade > 0 ? `${stats.avgGrade}%` : "-",
    }),
    {
      ...summaryItem({
        color: "rose",
        icon: FileText,
        key: "assignments",
        label: "Assignments",
        onClick: () => navigate("/t/assignments/all-assignments"),
        value: assignmentsCount,
      }),
      meta: stats.overdueAssignments > 0 ? `${stats.overdueAssignments} overdue` : "All active",
    },
  ];
}

function summaryItem({
  color,
  icon,
  key,
  label,
  onClick,
  value,
}: SummaryItemOptions): SummaryChipItem {
  return {
    key,
    label,
    value,
    icon,
    iconContainerClassName: `bg-${color}-500`,
    iconClassName: "text-white",
    surfaceClassName: `border-${color}-100 bg-${color}-50/70 ring-${color}-100`,
    onClick,
  };
}

function WelcomeBanner({
  dateLabel,
  pendingGrades,
  teacherFirstName,
  todaySlotCount,
}: {
  dateLabel: string;
  pendingGrades: number;
  teacherFirstName: string;
  todaySlotCount: number;
}) {
  return (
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
          {greeting()}, {teacherFirstName}!
        </h1>
        <p className="text-indigo-200 text-sm mt-1">
          {dateLabel} - {todaySlotCount} class{todaySlotCount !== 1 ? "es" : ""} today -{" "}
          {pendingGrades} submission{pendingGrades !== 1 ? "s" : ""} need grading
        </p>
      </div>
    </div>
  );
}

function PendingGradesAlert({
  onGradeNow,
  pendingGrades,
}: {
  onGradeNow: () => void;
  pendingGrades: number;
}) {
  if (pendingGrades <= 0) return null;

  return (
    <div className="bg-red-50 border border-red-200 rounded-2xl px-5 py-4 flex items-center gap-3">
      <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
      <div className="flex-1">
        <p className="text-sm font-bold text-red-700">
          {pendingGrades} submission{pendingGrades > 1 ? "s" : ""} need grading
        </p>
        <p className="text-xs text-red-500">Latest student work is waiting for review</p>
      </div>
      <button
        className="text-xs font-bold text-red-700 bg-red-100 px-3 py-1.5 rounded-xl hover:bg-red-200 transition-colors whitespace-nowrap cursor-pointer"
        onClick={onGradeNow}
        type="button"
      >
        Grade Now
      </button>
    </div>
  );
}

function SchedulePanel({
  isLoading,
  onOpenSchedule,
  todaySlots,
}: {
  isLoading: boolean;
  onOpenSchedule: () => void;
  todaySlots: TimetableSlot[];
}) {
  return (
    <div className="lg:col-span-1 bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <PanelHeader
        icon={<Calendar className="w-4 h-4 text-indigo-500" />}
        label="Today's Schedule"
        onAction={onOpenSchedule}
        actionLabel="Full view"
      />
      <SchedulePanelBody isLoading={isLoading} todaySlots={todaySlots} />
    </div>
  );
}

function PanelHeader({
  actionLabel,
  icon,
  label,
  onAction,
}: {
  actionLabel: string;
  icon: React.ReactNode;
  label: string;
  onAction: () => void;
}) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2">
        {icon}
        {label}
      </h2>
      <button
        className="text-xs text-indigo-600 font-semibold hover:underline cursor-pointer"
        onClick={onAction}
        type="button"
      >
        {actionLabel}
      </button>
    </div>
  );
}

function SchedulePanelBody({
  isLoading,
  todaySlots,
}: {
  isLoading: boolean;
  todaySlots: TimetableSlot[];
}) {
  if (isLoading) return <LoadingRows keys={SCHEDULE_SKELETON_KEYS} rowClassName="h-16" />;
  if (todaySlots.length === 0) return <EmptySchedule />;
  return <ScheduleList todaySlots={todaySlots} />;
}

function LoadingRows({ keys, rowClassName }: { keys: readonly string[]; rowClassName: string }) {
  return (
    <div className="space-y-3">
      {keys.map((key) => (
        <div className={`${rowClassName} bg-gray-100 rounded-xl animate-pulse`} key={key} />
      ))}
    </div>
  );
}

function EmptySchedule() {
  return (
    <div className="text-center py-10">
      <Calendar className="w-8 h-8 text-gray-200 mx-auto mb-2" />
      <p className="text-sm text-gray-400">No classes scheduled today</p>
      <p className="text-xs text-gray-300 mt-0.5">Enjoy your free day!</p>
    </div>
  );
}

function ScheduleList({ todaySlots }: { todaySlots: TimetableSlot[] }) {
  return (
    <div className="space-y-2">
      {todaySlots.map((slot, index) => (
        <motion.div
          animate={{ opacity: 1, x: 0 }}
          className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 border border-gray-100 hover:bg-indigo-50 hover:border-indigo-100 transition-colors"
          initial={{ opacity: 0, x: -8 }}
          key={slot.id}
          transition={{ delay: index * 0.05 }}
        >
          <div className="w-10 h-10 bg-indigo-100 rounded-xl flex flex-col items-center justify-center shrink-0">
            <span className="text-[10px] font-bold text-indigo-600 leading-none">
              P{slot.period}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-gray-900 truncate">Period {slot.period}</p>
            <p className="text-xs text-gray-500">
              {slot.start_time} - {slot.end_time}
              {slot.room ? ` - ${slot.room}` : ""}
            </p>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

function QuickActionsPanel({
  actions,
  onNavigate,
}: {
  actions: QuickAction[];
  onNavigate: (path: string) => void;
}) {
  return (
    <div className="lg:col-span-1 bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2 mb-4">
        <Zap className="w-4 h-4 text-amber-500" />
        Quick Actions
      </h2>
      <div className="grid grid-cols-2 gap-2.5">
        {actions.map((action) => (
          <QuickActionButton action={action} key={action.path} onNavigate={onNavigate} />
        ))}
      </div>
    </div>
  );
}

function QuickActionButton({
  action,
  onNavigate,
}: {
  action: QuickAction;
  onNavigate: (path: string) => void;
}) {
  const Icon = action.icon;
  return (
    <button
      className="flex flex-col gap-2 p-3.5 rounded-xl border border-gray-100 hover:border-indigo-200 hover:shadow-md transition-all text-start cursor-pointer"
      onClick={() => onNavigate(action.path)}
      type="button"
    >
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${action.color}`}>
        <Icon className="w-4 h-4 text-white" />
      </div>
      <p className="text-xs font-semibold text-gray-900 leading-tight">{action.label}</p>
      <p className="text-[10px] text-gray-400">{action.desc}</p>
    </button>
  );
}

function PulseAndClassesPanel({
  classes,
  isLoading,
  onOpenClasses,
  pulseData,
}: {
  classes: ClassRecord[];
  isLoading: boolean;
  onOpenClasses: () => void;
  pulseData: Parameters<typeof PulseScore>[0]["data"] | undefined;
}) {
  return (
    <div className="lg:col-span-1 space-y-5">
      {pulseData && <PulseScore data={pulseData} compact />}
      <TeacherClassesCard classes={classes} isLoading={isLoading} onOpenClasses={onOpenClasses} />
    </div>
  );
}

function TeacherClassesCard({
  classes,
  isLoading,
  onOpenClasses,
}: {
  classes: ClassRecord[];
  isLoading: boolean;
  onOpenClasses: () => void;
}) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <PanelHeader
        actionLabel="View all"
        icon={<BookMarked className="w-4 h-4 text-violet-500" />}
        label="My Classes"
        onAction={onOpenClasses}
      />
      {isLoading ? (
        <LoadingRows keys={CLASS_SKELETON_KEYS} rowClassName="h-14" />
      ) : classes.length === 0 ? (
        <EmptyClasses />
      ) : (
        <ClassList classes={classes.slice(0, 5)} onOpenClasses={onOpenClasses} />
      )}
    </div>
  );
}

function EmptyClasses() {
  return (
    <div className="text-center py-6">
      <BookMarked className="w-6 h-6 text-gray-200 mx-auto mb-1.5" />
      <p className="text-xs text-gray-400">No classes assigned</p>
    </div>
  );
}

function ClassList({
  classes,
  onOpenClasses,
}: {
  classes: ClassRecord[];
  onOpenClasses: () => void;
}) {
  return (
    <div className="space-y-2">
      {classes.map((classRecord) => (
        <ClassButton classRecord={classRecord} key={classRecord.id} onOpenClasses={onOpenClasses} />
      ))}
    </div>
  );
}

function ClassButton({
  classRecord,
  onOpenClasses,
}: {
  classRecord: ClassRecord;
  onOpenClasses: () => void;
}) {
  return (
    <button
      className="w-full flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-100 hover:bg-indigo-50 hover:border-indigo-100 transition-colors text-start cursor-pointer"
      onClick={onOpenClasses}
      type="button"
    >
      <div className="min-w-0">
        <p className="text-sm font-semibold text-gray-900 truncate">
          {classRecord.course_name ?? "Class"}
        </p>
        <p className="text-xs text-gray-500">
          {classRecord.room ?? "No room"}
          {classRecord.capacity ? ` - ${classRecord.capacity} students` : ""}
        </p>
      </div>
      <ClassCodeBadge classRecord={classRecord} />
    </button>
  );
}

function ClassCodeBadge({ classRecord }: { classRecord: ClassRecord }) {
  const hasCode = Boolean(classRecord.course_code);
  return (
    <span
      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
        hasCode ? "bg-indigo-50 text-indigo-700" : "bg-gray-100 text-gray-500"
      }`}
    >
      {classRecord.course_code ?? "Class"}
    </span>
  );
}

export default function Today() {
  const navigate = useNavigate();
  const { data: classes = [], isLoading: loadingClasses } = useTeacherClasses();
  const { data: assignments = [] } = useTeacherAssignments();
  const { data: attendance = [] } = useTeacherAttendance();
  const { data: grades = [] } = useTeacherGrades();
  const { data: timetable = [], isLoading: loadingTimetable } = useTeacherTimetable();
  const { data: pulseData } = usePulseScore();
  const { data: profile } = useTeacherProfile();
  const stats = useMemo(
    () => calculateStats(assignments, attendance, classes, grades),
    [assignments, attendance, classes, grades],
  );
  const dayName = todayName();
  const todaySlots = useMemo(() => todayTimetableSlots(timetable, dayName), [dayName, timetable]);
  const quickActions = useMemo(
    () => buildQuickActions(stats, todaySlots.length),
    [stats, todaySlots.length],
  );
  const summaryItems = useMemo(
    () => buildSummaryItems(assignments.length, navigate, stats),
    [assignments.length, navigate, stats],
  );

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
      initial={{ opacity: 0, y: 24 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
    >
      <div className="max-w-6xl mx-auto space-y-6">
        <WelcomeBanner
          dateLabel={todayDateLabel()}
          pendingGrades={stats.pendingGrades}
          teacherFirstName={firstName(profile)}
          todaySlotCount={todaySlots.length}
        />
        <SummaryChipStrip chipsClassName="gap-3" items={summaryItems} />
        <PendingGradesAlert
          onGradeNow={() => navigate("/t/assignments/submissions")}
          pendingGrades={stats.pendingGrades}
        />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <SchedulePanel
            isLoading={loadingTimetable}
            onOpenSchedule={() => navigate("/t/my-classes/my-timetable")}
            todaySlots={todaySlots}
          />
          <QuickActionsPanel actions={quickActions} onNavigate={navigate} />
          <PulseAndClassesPanel
            classes={classes}
            isLoading={loadingClasses}
            onOpenClasses={() => navigate("/t/my-classes/all-classes")}
            pulseData={pulseData}
          />
        </div>
      </div>
    </motion.div>
  );
}
