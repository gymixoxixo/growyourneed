import {
  Activity,
  AlertTriangle,
  Award,
  Bell,
  BookOpen,
  Bot,
  Bus,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  GraduationCap,
  Heart,
  HeartPulse,
  type LucideIcon,
  Mail,
  MapPin,
  Medal,
  MessageSquare,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Trophy,
  User,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import {
  type ComponentType,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import {
  type ParentBadgeAward,
  type ParentCertificate,
  useParentAchievements,
} from "../../../hooks/parent/useParentAchievements";
import { useParentAIProvider } from "../../../hooks/parent/useParentAIProvider";
import { useParentAnnouncements } from "../../../hooks/parent/useParentAnnouncements";
import {
  isParentAssignmentCompleted,
  type ParentChildAssignment,
  useParentAssignments,
} from "../../../hooks/parent/useParentAssignments";
import {
  type ParentChildAttendance,
  useParentAttendance,
} from "../../../hooks/parent/useParentAttendance";
import { type ParentChild, useParentChildren } from "../../../hooks/parent/useParentChildren";
import { useMyConferenceBookings } from "../../../hooks/parent/useParentConferences";
import { type ParentEvent, useParentEvents } from "../../../hooks/parent/useParentEvents";
import { type ParentExam, useParentExams } from "../../../hooks/parent/useParentExams";
import {
  getParentFeeBalance,
  getParentPaymentRecordedAt,
  type ParentFee,
  type ParentFeePayment,
  useParentFeePayments,
  useParentFees,
} from "../../../hooks/parent/useParentFees";
import { type ParentChildGrade, useParentGrades } from "../../../hooks/parent/useParentGrades";
import { type ParentHealthRecord, useParentHealth } from "../../../hooks/parent/useParentHealth";
import { type ParentMessage, useParentMessages } from "../../../hooks/parent/useParentMessages";
import {
  type ParentScheduleSlot,
  useParentSchedule,
} from "../../../hooks/parent/useParentSchedule";
import {
  type StudentTransport,
  useParentTransport,
} from "../../../hooks/parent/useParentTransport";
import { useMessageContacts } from "../../../hooks/platform/useMessageThreads";
import { useAuthSession } from "../../../lib/auth-session";
import {
  formatImmunizationEntry,
  hasImmunizationRecord,
  parseImmunizationEntries,
} from "../../../lib/immunizations";

interface CourseAverage {
  courseName: string;
  shortLabel: string;
  average: number;
}

interface ChildAttendanceSummary {
  total: number;
  present: number;
  absent: number;
  late: number;
  rate: number;
}

interface AssignmentSummary {
  dueToday: number;
  dueThisWeek: number;
  overdue: number;
  completed: number;
  total: number;
  completionRate: number;
}

interface TrendSummary {
  label: string;
  tone: Tone;
  icon: LucideIcon;
}

interface TransportStopSummary {
  label: string;
  time: string | null;
}

interface DashboardData {
  children: ParentChild[];
  selectedChild: ParentChild | null;
  selectedChildId: string | null;
  setSelectedChildId: (id: string) => void;
  userFirstName: string;
  childAttendance: ChildAttendanceSummary;
  attendanceTrend: TrendSummary;
  courseAverages: CourseAverage[];
  overallAverage: number | null;
  topCourse: CourseAverage | null;
  weakestCourse: CourseAverage | null;
  academicTrend: TrendSummary;
  academicPeriodLabel: string;
  assignments: ParentChildAssignment[];
  assignmentSummary: AssignmentSummary;
  messages: ParentMessage[];
  unreadMessages: number;
  teacherMessageCount: number;
  recentNotification: string;
  recentAnnouncements: ParentAnnouncementSummary[];
  selectedHealth: ParentHealthRecord | null;
  healthScore: number | null;
  healthAlerts: string[];
  allergyItems: string[];
  todaySchedule: ParentScheduleSlot[];
  currentClass: ParentScheduleSlot | null;
  nextClass: ParentScheduleSlot | null;
  remainingClasses: number;
  schoolTiming: string;
  upcomingEvents: ParentEvent[];
  upcomingExams: ParentExam[];
  nextMeetingLabel: string;
  nextEventCountdown: string;
  totalOutstanding: number;
  upcomingPayment: ParentFee | null;
  lastPayment: ParentFeePayment | null;
  paymentStatus: Tone;
  selectedTransport: StudentTransport | null;
  transportStops: string[];
  transportStopDetails: TransportStopSummary[];
  transportPickupTime: string | null;
  transportDropoffTime: string | null;
  selectedCertificates: ParentCertificate[];
  selectedBadges: ParentBadgeAward[];
  recentAchievement: string;
  insights: InsightItem[];
  aiPrompt: string;
  aiReady: boolean;
  aiProviderLoading: boolean;
  loading: {
    children: boolean;
    attendance: boolean;
    grades: boolean;
    assignments: boolean;
    messages: boolean;
    announcements: boolean;
    health: boolean;
    schedule: boolean;
    events: boolean;
    exams: boolean;
    fees: boolean;
    payments: boolean;
    transport: boolean;
    achievements: boolean;
    meetings: boolean;
  };
  errors: {
    health: boolean;
    transport: boolean;
  };
}

interface ParentAnnouncementSummary {
  id: string;
  title: string;
  content: string;
  created_at: string;
}

interface InsightItem {
  title: string;
  description: string;
  tone: Tone;
}

type Tone = "brand" | "success" | "warning" | "danger" | "neutral" | "ai";

type DashboardDetail = "health" | "schedule" | "upcoming" | "achievements" | "insights";

const TONE_STYLES: Record<
  Tone,
  { text: string; bg: string; border: string; dot: string; stroke: string }
> = {
  brand: {
    text: "text-indigo-700",
    bg: "bg-indigo-50",
    border: "border-indigo-100",
    dot: "bg-indigo-500",
    stroke: "#4f46e5",
  },
  success: {
    text: "text-emerald-700",
    bg: "bg-emerald-50",
    border: "border-emerald-100",
    dot: "bg-emerald-500",
    stroke: "#059669",
  },
  warning: {
    text: "text-amber-700",
    bg: "bg-amber-50",
    border: "border-amber-100",
    dot: "bg-amber-500",
    stroke: "#d97706",
  },
  danger: {
    text: "text-red-700",
    bg: "bg-red-50",
    border: "border-red-100",
    dot: "bg-red-500",
    stroke: "#dc2626",
  },
  neutral: {
    text: "text-slate-700",
    bg: "bg-slate-50",
    border: "border-slate-100",
    dot: "bg-slate-400",
    stroke: "#64748b",
  },
  ai: {
    text: "text-cyan-700",
    bg: "bg-cyan-50",
    border: "border-cyan-100",
    dot: "bg-cyan-500",
    stroke: "#0891b2",
  },
};

function useT() {
  const { t } = useTranslation();
  return useCallback(
    (key: string, fallback: string, vars?: Record<string, unknown>) =>
      String(t(key, { defaultValue: fallback, ...(vars ?? {}) })),
    [t],
  );
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function formatCurrency(amount: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

function dateKey(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function monthKey(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  return `${date.getFullYear()}-${month}`;
}

function dayName(date: Date): string {
  return (
    ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][date.getDay()] ??
    "sunday"
  );
}

function dateKeyFromValue(value: string | null | undefined): string | null {
  if (!value) return null;
  if (!(value.includes("T") || value.includes(" "))) return value.slice(0, 10);
  return dateKey(new Date(value));
}

function monthKeyFromValue(value: string | null | undefined): string | null {
  return dateKeyFromValue(value)?.slice(0, 7) ?? null;
}

function formatShortDate(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  const date =
    value.includes("T") || value.includes(" ") ? new Date(value) : new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatShortDateTime(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatCoordinate(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? value.toFixed(5) : "-";
}

function formatTime(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  return value.slice(0, 5);
}

function daysUntil(value: string | null | undefined): number | null {
  if (!value) return null;
  const target = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / 86_400_000);
}

function isFutureOrToday(value: string | null | undefined): boolean {
  const days = daysUntil(value);
  return days === null || days >= 0;
}

function timeToMinutes(value: string | null | undefined): number | null {
  if (!value) return null;
  const [hoursRaw, minutesRaw] = value.split(":");
  const hours = Number(hoursRaw);
  const minutes = Number(minutesRaw);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  return hours * 60 + minutes;
}

function splitField(value: string | null | undefined): string[] {
  if (!value?.trim()) return [];
  const trimmed = value.trim();
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return parsed
        .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
        .map((item) => item.trim());
    }
  } catch {
    // Fall through to comma-separated parsing.
  }
  return trimmed
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringFromKeys(record: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return null;
}

function extractTimeFromText(value: string): string | null {
  const match = value.match(/\b(?:[01]?\d|2[0-3]):[0-5]\d\b/);
  return match?.[0] ?? null;
}

function normalizeStopLabel(value: string): string {
  return value
    .replace(/\b(?:[01]?\d|2[0-3]):[0-5]\d\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function transportStopFromString(value: string): TransportStopSummary | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return {
    label: normalizeStopLabel(trimmed) || trimmed,
    time: extractTimeFromText(trimmed),
  };
}

function transportStopFromRecord(record: Record<string, unknown>): TransportStopSummary | null {
  const label = stringFromKeys(record, [
    "label",
    "name",
    "stop",
    "stop_name",
    "location",
    "address",
  ]);
  const time = stringFromKeys(record, [
    "time",
    "pickup_time",
    "dropoff_time",
    "arrival_time",
    "departure_time",
  ]);
  if (!(label || time)) return null;
  const text = [time, label].filter(Boolean).join(" ");
  return {
    label: label ?? text,
    time: time ?? extractTimeFromText(text),
  };
}

function parseTransportStopDetails(value: string | null | undefined): TransportStopSummary[] {
  if (!value?.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => {
          if (typeof item === "string") return transportStopFromString(item);
          if (isRecord(item)) return transportStopFromRecord(item);
          return null;
        })
        .filter((item): item is TransportStopSummary => item !== null);
    }
    if (isRecord(parsed)) {
      const stops = parsed.stops;
      if (Array.isArray(stops)) {
        return stops
          .map((item) => {
            if (typeof item === "string") return transportStopFromString(item);
            if (isRecord(item)) return transportStopFromRecord(item);
            return null;
          })
          .filter((item): item is TransportStopSummary => item !== null);
      }
      const singleStop = transportStopFromRecord(parsed);
      return singleStop ? [singleStop] : [];
    }
  } catch {
    return splitField(value)
      .map(transportStopFromString)
      .filter((item): item is TransportStopSummary => item !== null);
  }
  return splitField(value)
    .map(transportStopFromString)
    .filter((item): item is TransportStopSummary => item !== null);
}

function isCompletedAssignment(assignment: ParentChildAssignment): boolean {
  return isParentAssignmentCompleted(assignment);
}

function computeAttendance(records: ParentChildAttendance[]): ChildAttendanceSummary {
  const total = records.length;
  const present = records.filter((record) => record.status === "present").length;
  const absent = records.filter((record) => record.status === "absent").length;
  const late = records.filter((record) => record.status === "late").length;
  const rate = total > 0 ? Math.round((present / total) * 100) : 0;
  return { total, present, absent, late, rate };
}

function truncateLabel(value: string): string {
  return value.length <= 12 ? value : `${value.slice(0, 11)}...`;
}

function computeCourseAverages(grades: ParentChildGrade[]): CourseAverage[] {
  const map = new Map<string, { sum: number; count: number }>();
  for (const grade of grades) {
    if (typeof grade.score !== "number") continue;
    const courseName = grade.course_name?.trim() || "Unknown";
    const current = map.get(courseName) ?? { sum: 0, count: 0 };
    current.sum += grade.score;
    current.count += 1;
    map.set(courseName, current);
  }
  return [...map.entries()]
    .map(([courseName, bucket]) => ({
      courseName,
      shortLabel: truncateLabel(courseName),
      average: Math.round(bucket.sum / bucket.count),
    }))
    .sort((a, b) => b.average - a.average);
}

function average(values: number[]): number | null {
  if (!values.length) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function compareTrend(
  current: number | null,
  previous: number | null,
  td: ReturnType<typeof useT>,
): TrendSummary {
  if (current === null || previous === null) {
    return { label: td("parent.dashboard.trendStable", "Stable"), tone: "neutral", icon: Activity };
  }
  if (current > previous + 2) {
    return {
      label: td("parent.dashboard.trendUp", "Improving"),
      tone: "success",
      icon: TrendingUp,
    };
  }
  if (current < previous - 2) {
    return {
      label: td("parent.dashboard.trendDown", "Needs attention"),
      tone: "warning",
      icon: TrendingDown,
    };
  }
  return { label: td("parent.dashboard.trendStable", "Stable"), tone: "neutral", icon: Activity };
}

function useDashboardData(): DashboardData {
  const td = useT();
  const { user } = useAuthSession();
  const { data: children = [], isLoading: loadingChildren } = useParentChildren();
  const { data: grades = [], isLoading: loadingGrades } = useParentGrades();
  const { data: attendanceResponse, isLoading: loadingAttendance } = useParentAttendance();
  const { data: assignments = [], isLoading: loadingAssignments } = useParentAssignments();
  const { data: messages = [], isLoading: loadingMessages } = useParentMessages();
  const { data: announcements = [], isLoading: loadingAnnouncements } = useParentAnnouncements();
  const { data: contacts = [] } = useMessageContacts();
  const {
    data: healthRecords = [],
    isError: healthError,
    isLoading: loadingHealth,
  } = useParentHealth();
  const { data: schedule = [], isLoading: loadingSchedule } = useParentSchedule();
  const { data: events = [], isLoading: loadingEvents } = useParentEvents();
  const { data: exams = [], isLoading: loadingExams } = useParentExams();
  const { data: fees = [], isLoading: loadingFees } = useParentFees();
  const { data: payments = [], isLoading: loadingPayments } = useParentFeePayments();
  const { data: aiProvider, isLoading: loadingAIProvider } = useParentAIProvider();
  const {
    data: transport = [],
    isError: transportError,
    isLoading: loadingTransport,
  } = useParentTransport();
  const { data: achievements, isLoading: loadingAchievements } = useParentAchievements();
  const { data: meetings = [], isLoading: loadingMeetings } = useMyConferenceBookings();

  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);

  useEffect(() => {
    if (!children.length) {
      setSelectedChildId(null);
      return;
    }
    if (!(selectedChildId && children.some((child) => child.id === selectedChildId))) {
      setSelectedChildId(children[0].id);
    }
  }, [children, selectedChildId]);

  const userFirstName =
    (user.name?.trim() || user.email?.trim() || "Parent").split(" ")[0] ?? "Parent";
  const selectedChild =
    children.find((child) => child.id === selectedChildId) ?? children[0] ?? null;
  const attendanceRecords = attendanceResponse?.data ?? [];
  const today = useMemo(() => new Date(), []);
  const todayDateKey = dateKey(today);
  const currentMonthKey = monthKey(today);
  const previousMonthKey = monthKey(new Date(today.getFullYear(), today.getMonth() - 1, 1));
  const nowMinutes = timeToMinutes(`${today.getHours()}:${today.getMinutes()}`) ?? 0;

  const selectedAttendance = selectedChild
    ? attendanceRecords.filter((record) => record.student_id === selectedChild.id)
    : [];
  const currentMonthAttendance = selectedAttendance.filter(
    (record) => monthKeyFromValue(record.date) === currentMonthKey,
  );
  const previousMonthAttendance = selectedAttendance.filter(
    (record) => monthKeyFromValue(record.date) === previousMonthKey,
  );
  const childAttendance = computeAttendance(currentMonthAttendance);
  const attendanceTrend = compareTrend(
    currentMonthAttendance.length ? childAttendance.rate : null,
    previousMonthAttendance.length ? computeAttendance(previousMonthAttendance).rate : null,
    td,
  );

  const childGrades = selectedChild
    ? grades.filter((grade) => grade.student_id === selectedChild.id)
    : [];
  const latestSemester =
    [...childGrades]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .find((grade) => Boolean(grade.semester?.trim()))
      ?.semester?.trim() ?? null;
  const currentAcademicGrades = latestSemester
    ? childGrades.filter((grade) => grade.semester?.trim() === latestSemester)
    : childGrades;
  const academicPeriodLabel = latestSemester
    ? truncateLabel(latestSemester)
    : td("parent.dashboard.allGrades", "All grades");
  const courseAverages = computeCourseAverages(currentAcademicGrades);
  const overallAverage = average(courseAverages.map((course) => course.average));
  const topCourse = courseAverages[0] ?? null;
  const weakestCourse = courseAverages[courseAverages.length - 1] ?? null;
  const sortedGradeScores = [...currentAcademicGrades]
    .filter(
      (grade): grade is ParentChildGrade & { score: number } => typeof grade.score === "number",
    )
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map((grade) => grade.score);
  const academicTrend = compareTrend(
    average(sortedGradeScores.slice(0, 3)),
    average(sortedGradeScores.slice(3, 6)),
    td,
  );

  const selectedAssignments = selectedChild
    ? assignments.filter((assignment) => assignment.student_id === selectedChild.id)
    : [];
  const assignmentSummary = selectedAssignments.reduce<AssignmentSummary>(
    (summary, assignment) => {
      const completed = isCompletedAssignment(assignment);
      const assignmentDateKey = dateKeyFromValue(assignment.due_date);
      const dueDays = daysUntil(assignment.due_date);
      summary.total += 1;
      if (completed) summary.completed += 1;
      if (!completed && assignmentDateKey === todayDateKey) summary.dueToday += 1;
      if (!completed && dueDays !== null && dueDays >= 0 && dueDays <= 7) summary.dueThisWeek += 1;
      if (!completed && dueDays !== null && dueDays < 0) summary.overdue += 1;
      return summary;
    },
    { dueToday: 0, dueThisWeek: 0, overdue: 0, completed: 0, total: 0, completionRate: 0 },
  );
  assignmentSummary.completionRate =
    assignmentSummary.total > 0
      ? Math.round((assignmentSummary.completed / assignmentSummary.total) * 100)
      : 0;

  const teacherContactIds = new Set(
    contacts.filter((contact) => contact.role === "teacher").map((contact) => contact.id),
  );
  const sortedMessages = [...messages].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
  const unreadMessages = messages.filter((message) => message.is_read === 0).length;
  const teacherMessageCount = messages.filter(
    (message) =>
      message.sender_role === "teacher" ||
      (!message.sender_role && teacherContactIds.has(message.sender_id)),
  ).length;
  const recentAnnouncements = [...announcements]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 3);
  const latestAnnouncement = recentAnnouncements[0] ?? null;
  const latestMessage = sortedMessages[0] ?? null;
  const recentNotification =
    latestMessage &&
    (!latestAnnouncement ||
      new Date(latestMessage.created_at) >= new Date(latestAnnouncement.created_at))
      ? latestMessage.subject || latestMessage.content
      : latestAnnouncement?.title ||
        td("parent.dashboard.noNotifications", "No recent notifications");

  const selectedHealth = selectedChild
    ? (healthRecords.find((record) => record.student_id === selectedChild.id) ?? null)
    : null;
  const allergyItems = splitField(selectedHealth?.allergies);
  const conditionItems = splitField(selectedHealth?.conditions);
  const medicationItems = splitField(selectedHealth?.medications);
  const healthAlerts = [...allergyItems, ...conditionItems, ...medicationItems];
  const healthFieldsOnFile = selectedHealth
    ? [
        selectedHealth.allergies,
        selectedHealth.medications,
        selectedHealth.conditions,
        selectedHealth.immunizations_json,
        selectedHealth.emergency_contact,
        selectedHealth.blood_type,
        selectedHealth.last_clinic_visit,
      ].filter((value) => Boolean(value?.trim())).length
    : 0;
  const healthScore = selectedHealth ? Math.round((healthFieldsOnFile / 7) * 100) : null;

  const todaySchedule = selectedChild
    ? schedule
        .filter(
          (slot) => slot.student_id === selectedChild.id && slot.day_of_week === dayName(today),
        )
        .sort((a, b) => a.period - b.period)
    : [];
  const currentClass =
    todaySchedule.find((slot) => {
      const start = timeToMinutes(slot.start_time);
      const end = timeToMinutes(slot.end_time);
      return start !== null && end !== null && start <= nowMinutes && nowMinutes < end;
    }) ?? null;
  const nextClass =
    todaySchedule.find((slot) => {
      const start = timeToMinutes(slot.start_time);
      return start !== null && start > nowMinutes;
    }) ?? null;
  const remainingClasses = todaySchedule.filter((slot) => {
    const end = timeToMinutes(slot.end_time);
    return end !== null && end > nowMinutes;
  }).length;
  const schoolTiming =
    todaySchedule.length > 0
      ? `${formatTime(todaySchedule[0].start_time, "")} - ${formatTime(todaySchedule[todaySchedule.length - 1].end_time, "")}`
      : td("parent.dashboard.notScheduled", "Not scheduled");

  const upcomingEvents = events.filter((event) => isFutureOrToday(event.start_date)).slice(0, 4);
  const selectedExams = selectedChild
    ? exams.filter((exam) => exam.student_id === selectedChild.id || exam.student_id === null)
    : exams;
  const upcomingExams = selectedExams.filter((exam) => isFutureOrToday(exam.exam_date)).slice(0, 4);
  const nextBookedMeeting = [...meetings]
    .filter((meeting) => meeting.status === "booked" && isFutureOrToday(meeting.slot_date))
    .sort(
      (a, b) =>
        new Date(`${a.slot_date ?? "9999-12-31"}T00:00:00`).getTime() -
        new Date(`${b.slot_date ?? "9999-12-31"}T00:00:00`).getTime(),
    )[0];
  const nextMeetingLabel = nextBookedMeeting
    ? `${nextBookedMeeting.teacher_name ?? td("parent.dashboard.teacher", "Teacher")} - ${formatShortDate(nextBookedMeeting.slot_date, td("parent.dashboard.tbd", "TBD"))}`
    : td("parent.dashboard.noMeetingBooked", "Not booked");
  const nextEventCountdown = (() => {
    const nextDate =
      upcomingEvents[0]?.start_date ??
      upcomingExams[0]?.exam_date ??
      nextBookedMeeting?.slot_date ??
      null;
    const days = daysUntil(nextDate);
    if (days === null) return td("parent.dashboard.noCountdown", "No date");
    if (days === 0) return td("parent.dashboard.today", "Today");
    return td("parent.dashboard.daysShort", "{{count}}d", { count: days });
  })();

  const selectedFees = selectedChild
    ? fees.filter((fee) => fee.student_id === selectedChild.id || fee.student_id === null)
    : fees;
  const unpaidFees = selectedFees.filter((fee) => getParentFeeBalance(fee) > 0);
  const selectedPayments = selectedChild
    ? payments.filter((payment) => payment.student_id === selectedChild.id)
    : payments;
  const totalOutstanding = unpaidFees.reduce((sum, fee) => sum + getParentFeeBalance(fee), 0);
  const upcomingPayment =
    [...unpaidFees]
      .filter((fee) => fee.due_date)
      .sort(
        (a, b) =>
          new Date(a.due_date ?? "9999-12-31").getTime() -
          new Date(b.due_date ?? "9999-12-31").getTime(),
      )[0] ?? null;
  const lastPayment =
    [...selectedPayments]
      .filter((payment) => payment.status === "completed")
      .sort(
        (a, b) =>
          new Date(getParentPaymentRecordedAt(b)).getTime() -
          new Date(getParentPaymentRecordedAt(a)).getTime(),
      )[0] ?? null;
  const paymentStatus: Tone =
    totalOutstanding > 0
      ? upcomingPayment && daysUntil(upcomingPayment.due_date)! < 0
        ? "danger"
        : "warning"
      : "success";

  const selectedTransport = selectedChild
    ? (transport.find((item) => item.student_id === selectedChild.id) ?? null)
    : null;
  const transportStopDetails = parseTransportStopDetails(selectedTransport?.stops);
  const assignedStops = [
    selectedTransport?.pickup_stop ?? null,
    selectedTransport?.dropoff_stop ?? null,
  ].filter((stop): stop is string => Boolean(stop));
  const transportStops = assignedStops.length
    ? assignedStops
    : transportStopDetails.map((stop) => stop.label);
  const transportPickupTime =
    selectedTransport?.pickup_time ?? transportStopDetails[0]?.time ?? null;
  const transportDropoffTime =
    selectedTransport?.dropoff_time ??
    transportStopDetails[transportStopDetails.length - 1]?.time ??
    null;

  const certificateRows = achievements?.certificates ?? [];
  const badgeRows = achievements?.badges ?? [];
  const selectedCertificates = selectedChild
    ? certificateRows.filter((certificate) => certificate.student_id === selectedChild.id)
    : [];
  const selectedBadges = selectedChild
    ? badgeRows.filter((badge) => badge.student_id === selectedChild.id)
    : [];
  const recentCertificate = selectedCertificates[0] ?? null;
  const recentBadge = selectedBadges[0] ?? null;
  const recentAchievement =
    recentBadge &&
    (!recentCertificate ||
      new Date(recentBadge.created_at) >= new Date(recentCertificate.created_at))
      ? recentBadge.badge_name
      : (recentCertificate?.title ?? td("parent.dashboard.noAchievementsYet", "None recorded"));

  const academicInsight =
    weakestCourse && weakestCourse.average < 70
      ? {
          title: td("parent.dashboard.academicInsight", "Academic insight"),
          description: td(
            "parent.dashboard.academicInsightLow",
            "{{course}} needs support at {{score}}%.",
            {
              course: weakestCourse.courseName,
              score: weakestCourse.average,
            },
          ),
          tone: "warning" as Tone,
        }
      : {
          title: td("parent.dashboard.academicInsight", "Academic insight"),
          description: topCourse
            ? td("parent.dashboard.academicInsightGood", "{{course}} is the strongest subject.", {
                course: topCourse.courseName,
              })
            : td("parent.dashboard.academicInsightEmpty", "Grades will shape this insight."),
          tone: topCourse ? ("success" as Tone) : ("neutral" as Tone),
        };

  const attendanceInsight =
    childAttendance.total > 0 && childAttendance.rate < 92
      ? {
          title: td("parent.dashboard.attendanceInsight", "Attendance insight"),
          description: td(
            "parent.dashboard.attendanceInsightLow",
            "Attendance is {{rate}}% with {{late}} late arrivals.",
            {
              rate: childAttendance.rate,
              late: childAttendance.late,
            },
          ),
          tone: "warning" as Tone,
        }
      : {
          title: td("parent.dashboard.attendanceInsight", "Attendance insight"),
          description:
            childAttendance.total > 0
              ? td("parent.dashboard.attendanceInsightGood", "Attendance is steady at {{rate}}%.", {
                  rate: childAttendance.rate,
                })
              : td("parent.dashboard.attendanceInsightEmpty", "No attendance records yet."),
          tone: childAttendance.total > 0 ? ("success" as Tone) : ("neutral" as Tone),
        };

  const healthReminder = {
    title: td("parent.dashboard.healthReminder", "Health reminder"),
    description: selectedHealth
      ? healthAlerts.length > 0
        ? td("parent.dashboard.healthReminderAlerts", "{{count}} health note(s) are on file.", {
            count: healthAlerts.length,
          })
        : td(
            "parent.dashboard.healthReminderClear",
            "Health file is on record with no listed alerts.",
          )
      : td(
          "parent.dashboard.healthReminderMissing",
          "No parent-visible medical record is on file.",
        ),
    tone: selectedHealth
      ? healthAlerts.length > 0
        ? ("warning" as Tone)
        : ("success" as Tone)
      : ("neutral" as Tone),
  };

  const upcomingAction = {
    title: td("parent.dashboard.upcomingAction", "Upcoming action"),
    description:
      assignmentSummary.overdue > 0
        ? td("parent.dashboard.actionOverdue", "{{count}} overdue task(s) need review.", {
            count: assignmentSummary.overdue,
          })
        : upcomingPayment
          ? td("parent.dashboard.actionPayment", "Next payment is due {{date}}.", {
              date: formatShortDate(upcomingPayment.due_date, td("parent.dashboard.tbd", "TBD")),
            })
          : upcomingEvents[0]
            ? td("parent.dashboard.actionEvent", "Next event: {{title}}.", {
                title: upcomingEvents[0].title,
              })
            : td("parent.dashboard.actionClear", "No urgent action is queued."),
    tone:
      assignmentSummary.overdue > 0 || totalOutstanding > 0
        ? ("warning" as Tone)
        : ("neutral" as Tone),
  };

  const insights = [academicInsight, attendanceInsight, healthReminder, upcomingAction];
  const aiPrompt = td(
    "parent.dashboard.aiPrompt",
    "Create a concise parent action plan for {{name}}. Average: {{average}}. Attendance: {{attendance}}%. Overdue tasks: {{overdue}}. Health alerts: {{alerts}}. Next event countdown: {{countdown}}.",
    {
      name: selectedChild?.name ?? "my child",
      average: overallAverage ?? "not recorded",
      attendance: childAttendance.rate,
      overdue: assignmentSummary.overdue,
      alerts: healthAlerts.length,
      countdown: nextEventCountdown,
    },
  );

  return {
    children,
    selectedChild,
    selectedChildId,
    setSelectedChildId,
    userFirstName,
    childAttendance,
    attendanceTrend,
    courseAverages,
    overallAverage,
    topCourse,
    weakestCourse,
    academicTrend,
    academicPeriodLabel,
    assignments: selectedAssignments,
    assignmentSummary,
    messages,
    unreadMessages,
    teacherMessageCount,
    recentNotification,
    recentAnnouncements,
    selectedHealth,
    healthScore,
    healthAlerts,
    allergyItems,
    todaySchedule,
    currentClass,
    nextClass,
    remainingClasses,
    schoolTiming,
    upcomingEvents,
    upcomingExams,
    nextMeetingLabel,
    nextEventCountdown,
    totalOutstanding,
    upcomingPayment,
    lastPayment,
    paymentStatus,
    selectedTransport,
    transportStops,
    transportStopDetails,
    transportPickupTime,
    transportDropoffTime,
    selectedCertificates,
    selectedBadges,
    recentAchievement,
    insights,
    aiPrompt,
    aiReady: Boolean(aiProvider?.ready && aiProvider.capabilities.chat),
    aiProviderLoading: loadingAIProvider,
    loading: {
      children: loadingChildren,
      attendance: loadingAttendance,
      grades: loadingGrades,
      assignments: loadingAssignments,
      messages: loadingMessages,
      announcements: loadingAnnouncements,
      health: loadingHealth,
      schedule: loadingSchedule,
      events: loadingEvents,
      exams: loadingExams,
      fees: loadingFees,
      payments: loadingPayments,
      transport: loadingTransport,
      achievements: loadingAchievements,
      meetings: loadingMeetings,
    },
    errors: {
      health: healthError,
      transport: transportError,
    },
  };
}

function DashboardCard({
  index,
  title,
  icon: Icon,
  tone = "brand",
  badge,
  action,
  children,
  onClick,
  loading = false,
}: {
  index?: number;
  title: string;
  icon: LucideIcon;
  tone?: Tone;
  badge?: string;
  action?: ReactNode;
  children: ReactNode;
  onClick?: () => void;
  loading?: boolean;
}) {
  const toneStyle = TONE_STYLES[tone];
  const className =
    "group flex h-full min-h-[190px] flex-col overflow-hidden rounded-[20px] border border-slate-100/80 bg-white/92 p-3 text-start shadow-[0_10px_28px_rgba(15,23,42,0.07)] backdrop-blur transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_44px_rgba(15,23,42,0.12)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/35 sm:min-h-0";

  const content = (
    <>
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-[0.72rem] font-black text-white shadow-sm ${toneStyle.dot}`}
          >
            {index ?? <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
          </div>
          <h2 className="truncate text-[0.82rem] font-black text-slate-950">{title}</h2>
        </div>
        {action ??
          (badge ? (
            <span
              className={`shrink-0 rounded-xl border px-2.5 py-1 text-[0.68rem] font-bold ${toneStyle.bg} ${toneStyle.border} ${toneStyle.text}`}
            >
              {badge}
            </span>
          ) : null)}
      </div>
      {loading ? <CardSkeleton /> : <div className="flex min-h-0 flex-1 flex-col">{children}</div>}
    </>
  );

  if (onClick) {
    const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onClick();
      }
    };

    return (
      <article
        role="button"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={handleKeyDown}
        className={`${className} cursor-pointer`}
        aria-label={title}
      >
        {content}
      </article>
    );
  }

  return <article className={className}>{content}</article>;
}

function CardSkeleton() {
  return (
    <div className="flex flex-1 flex-col gap-2" aria-hidden="true">
      <div className="h-7 rounded-xl bg-slate-100" />
      <div className="h-3.5 w-5/6 rounded-full bg-slate-100" />
      <div className="h-3.5 w-2/3 rounded-full bg-slate-100" />
      <div className="mt-auto h-8 rounded-xl bg-slate-100" />
    </div>
  );
}

function ScoreRing({
  value,
  label,
  tone = "success",
  size = 76,
}: {
  value: number;
  label: string;
  tone?: Tone;
  size?: number;
}) {
  const radius = (size - 8) / 2;
  const circumference = 2 * Math.PI * radius;
  const normalized = Math.max(0, Math.min(value, 100));
  const dashOffset = circumference - (circumference * normalized) / 100;
  const style = TONE_STYLES[tone];

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ height: size, width: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="6"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={style.stroke}
          strokeWidth="6"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute text-center">
        <p className="text-lg font-black leading-none text-slate-950">{normalized}%</p>
        <p className="text-[0.58rem] font-semibold text-slate-500">{label}</p>
      </div>
    </div>
  );
}

function HealthScoreRing({
  value,
  tone = "success",
  label,
}: {
  value: number | null;
  tone?: Tone;
  label: string;
}) {
  const size = 76;
  const radius = (size - 8) / 2;
  const circumference = 2 * Math.PI * radius;
  const normalized = value === null ? 0 : Math.max(0, Math.min(value, 100));
  const dashOffset = circumference - (circumference * normalized) / 100;
  const style = TONE_STYLES[tone];
  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ height: size, width: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="6"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={style.stroke}
          strokeWidth="6"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute flex flex-col items-center text-center">
        <Heart className={`mb-0.5 h-4 w-4 fill-current ${style.text}`} aria-hidden="true" />
        <p className="text-sm font-black leading-none text-slate-950">
          {value === null ? "-" : `${normalized}%`}
        </p>
        <p className="text-[0.56rem] font-semibold text-slate-500">{label}</p>
      </div>
    </div>
  );
}

function StatPair({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[0.64rem] font-medium text-slate-500">{label}</p>
      <p className="truncate text-[0.8rem] font-bold text-slate-950">{value}</p>
    </div>
  );
}

function InfoRow({
  icon: Icon,
  label,
  value,
  tone = "neutral",
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  tone?: Tone;
}) {
  const style = TONE_STYLES[tone];
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-xl px-0.5 py-0.5">
      <div
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-lg ${style.bg} ${style.text}`}
      >
        <Icon className="h-3 w-3" aria-hidden="true" />
      </div>
      <span className="min-w-0 flex-1 truncate text-[0.68rem] font-semibold text-slate-600">
        {label}
      </span>
      <span
        className={`min-w-0 max-w-[48%] truncate text-end text-[0.68rem] font-black ${style.text}`}
      >
        {value}
      </span>
    </div>
  );
}

function ActionLink({ children }: { children: ReactNode }) {
  return (
    <div className="mt-auto flex h-7 items-center justify-center rounded-xl bg-slate-50 text-[0.68rem] font-black text-indigo-600 transition group-hover:bg-indigo-50">
      {children}
      <span className="ms-1.5" aria-hidden="true">
        -&gt;
      </span>
    </div>
  );
}

function MiniLine({ tone = "brand" }: { tone?: Tone }) {
  const stroke = TONE_STYLES[tone].stroke;
  return (
    <svg
      className="mt-auto h-8 w-full"
      viewBox="0 0 180 40"
      aria-hidden="true"
      preserveAspectRatio="none"
    >
      <path
        d="M2 28 C20 8, 36 8, 54 26 S90 34, 108 14 S142 4, 178 12"
        fill="none"
        stroke={`${stroke}22`}
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path
        d="M2 28 C20 8, 36 8, 54 26 S90 34, 108 14 S142 4, 178 12"
        fill="none"
        stroke={stroke}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {[2, 54, 108, 178].map((x, index) => (
        <circle key={x} cx={x} cy={[28, 26, 14, 12][index]} r="2.7" fill={stroke} />
      ))}
    </svg>
  );
}

function EmptyCopy({ children }: { children: ReactNode }) {
  return <p className="my-auto text-sm font-medium text-slate-500">{children}</p>;
}

function DashboardHeader({ data }: { data: DashboardData }) {
  const td = useT();

  return (
    <div className="flex shrink-0 flex-col gap-2 rounded-[20px] border border-white/70 bg-white/70 px-3 py-2.5 shadow-[0_12px_30px_rgba(15,23,42,0.07)] backdrop-blur-xl md:flex-row md:items-center md:justify-between md:px-4">
      <div className="min-w-0">
        <p className="truncate text-sm font-bold text-slate-950">
          {td("parent.dashboard.greeting", "Hi, {{name}}", { name: data.userFirstName })}
        </p>
        <p className="truncate text-xs font-medium text-slate-500">
          {data.selectedChild
            ? td("parent.dashboard.summaryFor", "Snapshot for {{name}}", {
                name: data.selectedChild.name,
              })
            : td("parent.dashboard.noLinkedChildren", "No linked children")}
        </p>
      </div>

      <div className="flex min-w-0 items-center gap-2">
        <span className="hidden text-xs font-semibold text-slate-500 sm:inline">
          {td("parent.dashboard.linkedChildren", "{{count}} linked", {
            count: data.children.length,
          })}
        </span>
        {data.children.length > 1 ? (
          <select
            value={data.selectedChildId ?? ""}
            onChange={(event) => data.setSelectedChildId(event.target.value)}
            aria-label={td("parent.dashboard.childSwitcherLabel", "Select child")}
            className="h-9 min-w-0 rounded-2xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 shadow-sm outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
          >
            {data.children.map((child) => (
              <option key={child.id} value={child.id}>
                {child.name}
              </option>
            ))}
          </select>
        ) : null}
      </div>
    </div>
  );
}

function StudentSnapshotCard({ data }: { data: DashboardData }) {
  const td = useT();
  const navigate = useNavigate();
  const child = data.selectedChild;

  if (!child) {
    return (
      <DashboardCard
        index={1}
        title={td("parent.dashboard.studentSnapshot", "Student Snapshot")}
        icon={User}
        tone="brand"
        loading={data.loading.children}
      >
        <EmptyCopy>
          {td("parent.dashboard.noChildrenBody", "Linked student records will appear here.")}
        </EmptyCopy>
      </DashboardCard>
    );
  }

  const studentIdentifier = child.card_number || child.id.slice(0, 12).toUpperCase();

  return (
    <DashboardCard
      index={1}
      title={td("parent.dashboard.studentSnapshot", "Student Snapshot")}
      icon={User}
      tone="brand"
      loading={data.loading.children}
      onClick={() =>
        navigate(`/p/my-children/child-detail?student=${encodeURIComponent(child.id)}`)
      }
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            {child.photo_url ? (
              <img
                src={child.photo_url}
                alt={child.name}
                className="h-20 w-20 rounded-full object-cover ring-4 ring-slate-100"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-indigo-600 text-xl font-black text-white ring-4 ring-slate-100">
                {getInitials(child.name)}
              </div>
            )}
            <span className="absolute -bottom-1 end-0 rounded-full bg-emerald-500 px-2 py-0.5 text-[0.58rem] font-black text-white shadow-sm">
              {child.status}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-lg font-black text-slate-950">{child.name}</h3>
            <p className="mt-1 truncate text-[0.76rem] font-bold text-slate-500">
              {child.grade || td("parent.dashboard.notRecorded", "Not recorded")}
              {"  /  "}
              {child.class_name || td("parent.dashboard.notRecorded", "Not recorded")}
            </p>
            <p className="mt-2 text-[0.72rem] font-semibold text-slate-500">
              {td("parent.dashboard.studentId", "Student ID")}
            </p>
            <p className="truncate text-[0.78rem] font-black text-indigo-700">
              {studentIdentifier}
            </p>
          </div>
        </div>
        <div className="mt-auto grid grid-cols-2 gap-2 rounded-2xl bg-slate-50 p-3">
          <StatPair
            label={td("parent.dashboard.enrollmentStatus", "Enrollment status")}
            value={child.status}
          />
          <StatPair
            label={td("parent.dashboard.academicYear", "Academic Year")}
            value={child.academic_year ?? td("parent.dashboard.notRecorded", "Not recorded")}
          />
        </div>
      </div>
    </DashboardCard>
  );
}

function HealthPulseCard({
  data,
  onOpenDetail,
}: {
  data: DashboardData;
  onOpenDetail: (detail: DashboardDetail) => void;
}) {
  const td = useT();
  const record = data.selectedHealth;
  const immunizationEntries = parseImmunizationEntries(record?.immunizations_json);
  const hasVaccinations = hasImmunizationRecord(record?.immunizations_json);
  const vaccinationLabel = immunizationEntries.length
    ? td("parent.dashboard.vaccinationCount", "{{count}} on file", {
        count: immunizationEntries.length,
      })
    : hasVaccinations
      ? td("parent.dashboard.onFile", "On file")
      : td("parent.dashboard.notRecorded", "Not recorded");
  const lastClinicVisitLabel = record?.last_clinic_visit
    ? formatShortDate(record.last_clinic_visit, td("parent.dashboard.notRecorded", "Not recorded"))
    : td("parent.dashboard.notRecorded", "Not recorded");
  const alertTone: Tone = data.errors.health
    ? "danger"
    : !record
      ? "neutral"
      : data.healthAlerts.length > 0
        ? "warning"
        : "success";
  const healthBadge = data.errors.health
    ? td("parent.dashboard.unavailable", "Unavailable")
    : !record
      ? td("parent.dashboard.noRecord", "No record")
      : data.healthAlerts.length > 0
        ? td("parent.dashboard.alertsOnFile", "Alerts on file")
        : td("parent.dashboard.clear", "Clear");

  return (
    <DashboardCard
      index={2}
      title={td("parent.dashboard.healthPulse", "Health Pulse")}
      icon={HeartPulse}
      tone={alertTone}
      badge={healthBadge}
      loading={data.loading.health}
      onClick={() => onOpenDetail("health")}
    >
      {data.errors.health ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-2xl bg-red-50 px-3 py-4 text-center">
          <AlertTriangle className="h-6 w-6 text-red-600" aria-hidden="true" />
          <p className="mt-2 text-xs font-black text-red-700">
            {td("parent.dashboard.healthUnavailable", "Health data could not be loaded.")}
          </p>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-h-0 items-center gap-3">
            <HealthScoreRing
              value={data.healthScore}
              tone={alertTone}
              label={td("parent.dashboard.healthFile", "File")}
            />
            <div className="min-w-0 flex-1 space-y-1">
              <InfoRow
                icon={HeartPulse}
                label={td("parent.dashboard.allergies", "Allergies")}
                value={data.allergyItems.length || td("parent.dashboard.none", "None")}
                tone={data.allergyItems.length ? "danger" : "success"}
              />
              <InfoRow
                icon={CheckCircle2}
                label={td("parent.dashboard.vaccinations", "Vaccinations")}
                value={vaccinationLabel}
                tone={hasVaccinations ? "success" : "neutral"}
              />
              <InfoRow
                icon={Clock}
                label={td("parent.dashboard.lastClinicVisit", "Last clinic visit")}
                value={lastClinicVisitLabel}
                tone={record?.last_clinic_visit ? "success" : "warning"}
              />
            </div>
          </div>
          <div
            className={`mt-auto flex items-center gap-2 rounded-2xl px-3 py-1.5 ${TONE_STYLES[alertTone].bg}`}
          >
            <CheckCircle2
              className={`h-4 w-4 shrink-0 ${TONE_STYLES[alertTone].text}`}
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1 truncate text-[0.72rem] font-black text-slate-700">
              {td("parent.dashboard.medicalAlerts", "Medical Alerts")}
            </span>
            <span className={`text-[0.72rem] font-black ${TONE_STYLES[alertTone].text}`}>
              {data.healthAlerts.length || td("parent.dashboard.none", "None")}
            </span>
          </div>
        </div>
      )}
    </DashboardCard>
  );
}

function PresenceCard({ data }: { data: DashboardData }) {
  const td = useT();
  const navigate = useNavigate();
  const trendIcon = data.attendanceTrend.icon;
  const TrendIcon = trendIcon;

  return (
    <DashboardCard
      index={3}
      title={td("parent.dashboard.presence", "Presence")}
      icon={Activity}
      tone="brand"
      badge={td("parent.dashboard.thisMonth", "This Month")}
      loading={data.loading.attendance}
      onClick={() => navigate("/p/attendance/summary")}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center gap-3">
          <ScoreRing
            value={data.childAttendance.rate}
            label={td("parent.dashboard.present", "Present")}
            tone="success"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <InfoRow
              icon={CheckCircle2}
              label={td("parent.dashboard.present", "Present")}
              value={`${data.childAttendance.present} days`}
              tone="success"
            />
            <InfoRow
              icon={XCircle}
              label={td("parent.dashboard.absent", "Absent")}
              value={`${data.childAttendance.absent} day`}
              tone={data.childAttendance.absent ? "danger" : "neutral"}
            />
            <InfoRow
              icon={Clock}
              label={td("parent.dashboard.late", "Late")}
              value={`${data.childAttendance.late} day`}
              tone={data.childAttendance.late ? "warning" : "neutral"}
            />
          </div>
        </div>
        <div className="mt-auto flex items-center gap-2 rounded-2xl bg-emerald-50 px-3 py-1.5">
          <TrendIcon
            className={`h-4 w-4 shrink-0 ${TONE_STYLES[data.attendanceTrend.tone].text}`}
            aria-hidden="true"
          />
          <span className="truncate text-[0.72rem] font-black text-slate-700">
            {data.attendanceTrend.label}
          </span>
        </div>
      </div>
    </DashboardCard>
  );
}

function AcademicScoreCard({ data }: { data: DashboardData }) {
  const td = useT();
  const navigate = useNavigate();
  const TrendIcon = data.academicTrend.icon;
  const gpa =
    data.overallAverage !== null
      ? `${((data.overallAverage / 100) * 4).toFixed(1)} / 4.0`
      : td("parent.dashboard.notRecorded", "Not recorded");

  return (
    <DashboardCard
      index={4}
      title={td("parent.dashboard.academicScore", "Academic Score")}
      icon={GraduationCap}
      tone="brand"
      badge={data.academicPeriodLabel}
      loading={data.loading.grades}
      onClick={() => navigate("/p/grades/all-grades")}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center gap-3">
          <ScoreRing
            value={data.overallAverage ?? 0}
            label={td("parent.dashboard.average", "Average")}
            tone="brand"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <InfoRow
              icon={GraduationCap}
              label={td("parent.dashboard.gpa", "GPA")}
              value={gpa}
              tone="neutral"
            />
            <InfoRow
              icon={BookOpen}
              label={td("parent.dashboard.topSubject", "Top subject")}
              value={
                data.topCourse?.courseName ?? td("parent.dashboard.notRecorded", "Not recorded")
              }
              tone="brand"
            />
            <div
              className={`flex min-w-0 items-center gap-2 rounded-xl px-0.5 py-0.5 text-[0.68rem] font-black ${TONE_STYLES[data.academicTrend.tone].text}`}
            >
              <TrendIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">
                {td("parent.dashboard.trend", "Trend")}
              </span>
              <span className="min-w-0 max-w-[48%] truncate text-end">
                {data.academicTrend.label}
              </span>
            </div>
          </div>
        </div>
        {data.courseAverages.length ? (
          <MiniLine tone="brand" />
        ) : (
          <EmptyCopy>{td("parent.dashboard.noGrades", "No grade records yet.")}</EmptyCopy>
        )}
      </div>
    </DashboardCard>
  );
}

function LearningTasksCard({ data }: { data: DashboardData }) {
  const td = useT();
  const navigate = useNavigate();
  const summary = data.assignmentSummary;
  const tone: Tone = summary.overdue > 0 ? "danger" : summary.dueToday > 0 ? "warning" : "success";

  return (
    <DashboardCard
      index={5}
      title={td("parent.dashboard.learningTasks", "Learning Tasks")}
      icon={BookOpen}
      tone="warning"
      loading={data.loading.assignments}
      onClick={() => navigate("/p/assignments/all-assignments")}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <InfoRow
              icon={Clock}
              label={td("parent.dashboard.dueToday", "Due Today")}
              value={summary.dueToday}
              tone={summary.dueToday ? "danger" : "neutral"}
            />
            <InfoRow
              icon={CalendarDays}
              label={td("parent.dashboard.dueThisWeek", "Due This Week")}
              value={summary.dueThisWeek}
              tone="warning"
            />
            <InfoRow
              icon={AlertTriangle}
              label={td("parent.dashboard.overdue", "Overdue")}
              value={summary.overdue}
              tone={summary.overdue ? "danger" : "neutral"}
            />
            <InfoRow
              icon={CheckCircle2}
              label={td("parent.dashboard.completed", "Completed")}
              value={summary.completed}
              tone="success"
            />
          </div>
          <ScoreRing
            value={summary.completionRate}
            label={td("parent.dashboard.completed", "Completed")}
            tone={tone}
          />
        </div>
        <ActionLink>{td("parent.dashboard.viewAllTasks", "View All Tasks")}</ActionLink>
      </div>
    </DashboardCard>
  );
}

function CommunicationHubCard({ data }: { data: DashboardData }) {
  const td = useT();
  const navigate = useNavigate();
  const tone: Tone = data.unreadMessages > 0 ? "warning" : "success";

  return (
    <DashboardCard
      index={6}
      title={td("parent.dashboard.communicationHub", "Communication Hub")}
      icon={MessageSquare}
      tone="brand"
      loading={data.loading.messages || data.loading.announcements}
      onClick={() => navigate("/p/messages/inbox")}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="space-y-1">
          <InfoRow
            icon={Mail}
            label={td("parent.dashboard.unreadMessages", "Unread Messages")}
            value={data.unreadMessages}
            tone={tone}
          />
          <InfoRow
            icon={MessageSquare}
            label={td("parent.dashboard.teacherMessages", "Teacher Messages")}
            value={data.teacherMessageCount}
            tone="brand"
          />
          <InfoRow
            icon={Bell}
            label={td("parent.dashboard.schoolAnnouncements", "School Announcements")}
            value={data.recentAnnouncements.length}
            tone="warning"
          />
          <div className="flex min-w-0 items-center gap-2 rounded-xl px-0.5 py-0.5">
            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
              <FileText className="h-3 w-3" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[0.68rem] font-semibold text-slate-500">
                {td("parent.dashboard.recent", "Recent")}
              </p>
              <p className="truncate text-[0.68rem] font-black text-slate-700">
                {data.recentNotification}
              </p>
            </div>
          </div>
        </div>
        <ActionLink>{td("parent.dashboard.goToMessages", "Go to Messages")}</ActionLink>
      </div>
    </DashboardCard>
  );
}

function TodayJourneyCard({
  data,
  onOpenDetail,
}: {
  data: DashboardData;
  onOpenDetail: (detail: DashboardDetail) => void;
}) {
  const td = useT();

  return (
    <DashboardCard
      index={7}
      title={td("parent.dashboard.todaysJourney", "Today's Journey")}
      icon={CalendarDays}
      tone="ai"
      badge={
        data.todaySchedule.length
          ? td("parent.dashboard.remainingShort", "{{count}} left", {
              count: data.remainingClasses,
            })
          : undefined
      }
      loading={data.loading.schedule}
      onClick={() => onOpenDetail("schedule")}
    >
      {data.todaySchedule.length ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="space-y-1.5">
            {data.todaySchedule.slice(0, 3).map((slot, index) => {
              const active =
                data.currentClass?.id === slot.id || (!data.currentClass && index === 0);
              return (
                <div
                  key={`${slot.id}-${slot.student_id}`}
                  className="grid grid-cols-[58px_1fr_auto] items-center gap-2"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${active ? "bg-emerald-500" : "border border-slate-300 bg-white"}`}
                    />
                    <span className="text-[0.68rem] font-bold text-slate-500">
                      {formatTime(slot.start_time, "")}
                    </span>
                  </div>
                  <div
                    className={`min-w-0 rounded-xl px-3 py-2 ${active ? "bg-emerald-50" : "bg-slate-50"}`}
                  >
                    <p className="truncate text-[0.78rem] font-black text-slate-950">
                      {slot.course_name ?? td("parent.dashboard.class", "Class")}
                    </p>
                  </div>
                  <span
                    className={`rounded-lg px-2 py-1 text-[0.62rem] font-black ${active ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}
                  >
                    {active ? td("parent.dashboard.inProgress", "In Progress") : slot.period}
                  </span>
                </div>
              );
            })}
          </div>
          <ActionLink>{td("parent.dashboard.viewFullTimetable", "View Full Timetable")}</ActionLink>
        </div>
      ) : (
        <EmptyCopy>
          {td("parent.dashboard.noSchedule", "No timetable is linked for today.")}
        </EmptyCopy>
      )}
    </DashboardCard>
  );
}

function WhatsNextCard({
  data,
  onOpenDetail,
}: {
  data: DashboardData;
  onOpenDetail: (detail: DashboardDetail) => void;
}) {
  const td = useT();
  const nextEvent = data.upcomingEvents[0] ?? null;
  const nextExam = data.upcomingExams[0] ?? null;
  const nextEventDate = nextEvent?.start_date ?? null;
  const nextExamDate = nextExam?.exam_date ?? null;

  return (
    <DashboardCard
      index={8}
      title={td("parent.dashboard.whatsNext", "What's Next")}
      icon={Sparkles}
      tone="warning"
      loading={data.loading.events || data.loading.exams || data.loading.meetings}
      onClick={() => onOpenDetail("upcoming")}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="space-y-1.5">
          {[
            {
              icon: CalendarDays,
              label: td("parent.dashboard.nextEvent", "Next Event"),
              title: nextEvent?.title ?? td("parent.dashboard.none", "None"),
              date: nextEventDate,
              tone: "warning" as Tone,
            },
            {
              icon: BookOpen,
              label: td("parent.dashboard.upcomingExam", "Upcoming Exam"),
              title: nextExam?.title ?? td("parent.dashboard.none", "None"),
              date: nextExamDate,
              tone: "danger" as Tone,
            },
            {
              icon: User,
              label: td("parent.dashboard.parentMeeting", "Parent Meeting"),
              title: data.nextMeetingLabel,
              date: null,
              tone: "brand" as Tone,
            },
          ].map((item) => {
            const Icon = item.icon;
            const days = daysUntil(item.date);
            const dayText =
              days === null
                ? "-"
                : days === 0
                  ? td("parent.dashboard.today", "Today")
                  : String(days);
            return (
              <div key={item.label} className="grid grid-cols-[28px_1fr_40px] items-center gap-2">
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-xl ${TONE_STYLES[item.tone].bg} ${TONE_STYLES[item.tone].text}`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[0.66rem] font-bold text-slate-500">{item.label}</p>
                  <p className="truncate text-[0.72rem] font-black text-slate-950">{item.title}</p>
                </div>
                <div className="rounded-xl bg-slate-50 px-1.5 py-0.5 text-center">
                  <p className="text-xs font-black text-slate-900">{dayText}</p>
                  <p className="text-[0.52rem] font-bold uppercase text-slate-400">
                    {item.date
                      ? formatShortDate(item.date, "").split(" ")[0]
                      : td("parent.dashboard.date", "Date")}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
        <ActionLink>{td("parent.dashboard.viewCalendar", "View Calendar")}</ActionLink>
      </div>
    </DashboardCard>
  );
}

function FinanceCenterCard({ data }: { data: DashboardData }) {
  const td = useT();
  const navigate = useNavigate();
  const paymentBadge =
    data.totalOutstanding === 0
      ? td("parent.dashboard.paid", "Paid")
      : data.paymentStatus === "danger"
        ? td("parent.dashboard.overdue", "Overdue")
        : td("parent.dashboard.pending", "Pending");

  return (
    <DashboardCard
      index={9}
      title={td("parent.dashboard.financeCenter", "Finance Center")}
      icon={CreditCard}
      tone={data.paymentStatus}
      badge={paymentBadge}
      loading={data.loading.fees || data.loading.payments}
      onClick={() => navigate("/p/fees/outstanding")}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[0.72rem] font-semibold text-slate-500">
              {td("parent.dashboard.outstandingBalance", "Outstanding balance")}
            </p>
            <p
              className={`truncate text-lg font-black ${data.totalOutstanding > 0 ? "text-red-500" : "text-emerald-600"}`}
            >
              {formatCurrency(data.totalOutstanding)}
            </p>
          </div>
          {data.upcomingPayment ? (
            <span className="max-w-[46%] shrink-0 truncate rounded-xl bg-red-50 px-2 py-1 text-[0.62rem] font-black text-red-600">
              {td("parent.dashboard.due", "Due")}:{" "}
              {formatShortDate(data.upcomingPayment.due_date, td("parent.dashboard.tbd", "TBD"))}
            </span>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-slate-50 p-1.5">
            <StatPair
              label={td("parent.dashboard.lastPayment", "Last Payment")}
              value={
                data.lastPayment
                  ? formatCurrency(Number(data.lastPayment.amount || 0), data.lastPayment.currency)
                  : td("parent.dashboard.notRecorded", "Not recorded")
              }
            />
            <p className="mt-0.5 truncate text-[0.62rem] font-bold text-slate-500">
              {data.lastPayment
                ? formatShortDate(
                    getParentPaymentRecordedAt(data.lastPayment),
                    td("parent.dashboard.tbd", "TBD"),
                  )
                : td("parent.dashboard.notRecorded", "Not recorded")}
            </p>
          </div>
          <div className="rounded-2xl bg-indigo-50 p-1.5">
            <StatPair
              label={td("parent.dashboard.nextPayment", "Next Payment")}
              value={
                data.upcomingPayment
                  ? formatCurrency(getParentFeeBalance(data.upcomingPayment))
                  : formatCurrency(0)
              }
            />
            <p className="mt-0.5 truncate text-[0.62rem] font-bold text-indigo-600">
              {data.upcomingPayment
                ? formatShortDate(data.upcomingPayment.due_date, td("parent.dashboard.tbd", "TBD"))
                : td("parent.dashboard.none", "None")}
            </p>
          </div>
        </div>
        <ActionLink>{td("parent.dashboard.viewTransactions", "View Transactions")}</ActionLink>
      </div>
    </DashboardCard>
  );
}

function TransportLiveCard({ data }: { data: DashboardData }) {
  const td = useT();
  const navigate = useNavigate();
  const transport = data.selectedTransport;
  const transportTone: Tone = data.errors.transport
    ? "danger"
    : transport?.status === "active"
      ? "success"
      : transport?.status === "maintenance"
        ? "warning"
        : "neutral";
  const hasLiveLocation =
    typeof transport?.current_latitude === "number" &&
    Number.isFinite(transport.current_latitude) &&
    typeof transport.current_longitude === "number" &&
    Number.isFinite(transport.current_longitude);

  return (
    <DashboardCard
      index={10}
      title={td("parent.dashboard.transportLive", "Transport Live")}
      icon={Bus}
      tone={transportTone}
      badge={
        data.errors.transport
          ? td("parent.dashboard.unavailable", "Unavailable")
          : (transport?.status ?? td("parent.dashboard.unavailable", "Unavailable"))
      }
      loading={data.loading.transport}
      onClick={() => navigate("/p/transport/my-route")}
    >
      {data.errors.transport ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-2xl bg-red-50 px-3 py-4 text-center">
          <AlertTriangle className="h-6 w-6 text-red-600" aria-hidden="true" />
          <p className="mt-2 text-xs font-black text-red-700">
            {td("parent.dashboard.transportUnavailable", "Transport data could not be loaded.")}
          </p>
        </div>
      ) : transport?.transport_id ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-3 text-[0.75rem]">
              <span className="font-semibold text-slate-500">
                {td("parent.dashboard.busRoute", "Bus Route")}
              </span>
              <span className="font-black text-slate-950">
                {transport.route_name ?? td("parent.dashboard.notRecorded", "Not recorded")}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 text-[0.75rem]">
              <span className="font-semibold text-slate-500">
                {td("parent.dashboard.busNumber", "Bus Number")}
              </span>
              <span className="font-black text-slate-950">
                {transport.vehicle_number ?? td("parent.dashboard.notRecorded", "Not recorded")}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 text-[0.75rem]">
              <span className="font-semibold text-slate-500">
                {td("parent.dashboard.pickupTime", "Pickup Time")}
              </span>
              <span className="font-black text-slate-950">
                {data.transportPickupTime ?? td("parent.dashboard.notRecorded", "Not recorded")}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 text-[0.75rem]">
              <span className="font-semibold text-slate-500">
                {td("parent.dashboard.dropoffTime", "Drop-off Time")}
              </span>
              <span className="font-black text-slate-950">
                {data.transportDropoffTime ?? td("parent.dashboard.notRecorded", "Not recorded")}
              </span>
            </div>
          </div>
          <div
            className={`mt-auto flex items-center gap-2 rounded-2xl px-3 py-2 ${hasLiveLocation ? "bg-emerald-50" : "bg-slate-50"}`}
          >
            <div
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-white ${hasLiveLocation ? "bg-emerald-500" : "bg-slate-400"}`}
            >
              {hasLiveLocation ? (
                <MapPin className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Bus className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p
                className={`truncate text-[0.72rem] font-black ${hasLiveLocation ? "text-emerald-700" : "text-slate-700"}`}
              >
                {hasLiveLocation
                  ? td("parent.dashboard.gpsLive", "GPS live")
                  : transport.status === "active"
                    ? td("parent.dashboard.routeActive", "Route active")
                    : transport.status}
              </p>
              <p className="truncate text-[0.62rem] font-semibold text-slate-500">
                {hasLiveLocation
                  ? `${formatCoordinate(transport.current_latitude)}, ${formatCoordinate(transport.current_longitude)} - ${formatShortDateTime(transport.location_updated_at, td("parent.dashboard.timeNotRecorded", "Time not recorded"))}`
                  : data.transportStops.length
                    ? data.transportStops.slice(0, 2).join(" / ")
                    : td("parent.dashboard.liveNotConfigured", "Live tracking not configured")}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <EmptyCopy>
          {td("parent.dashboard.noTransport", "No transport route is assigned.")}
        </EmptyCopy>
      )}
    </DashboardCard>
  );
}

function AchievementsCard({
  data,
  onOpenDetail,
}: {
  data: DashboardData;
  onOpenDetail: (detail: DashboardDetail) => void;
}) {
  const td = useT();
  const total = data.selectedCertificates.length + data.selectedBadges.length;

  return (
    <DashboardCard
      index={11}
      title={td("parent.dashboard.achievements", "Achievements")}
      icon={Trophy}
      tone="warning"
      action={
        <span className="text-[0.68rem] font-black text-indigo-600">
          {td("parent.dashboard.viewAll", "View All")}
        </span>
      }
      loading={data.loading.achievements}
      onClick={() => onOpenDetail("achievements")}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            {
              icon: Award,
              label: td("parent.dashboard.awards", "Awards"),
              value: total,
              tone: "warning" as Tone,
            },
            {
              icon: FileText,
              label: td("parent.dashboard.certificates", "Certificates"),
              value: data.selectedCertificates.length,
              tone: "brand" as Tone,
            },
            {
              icon: Medal,
              label: td("parent.dashboard.badges", "Badges"),
              value: data.selectedBadges.length,
              tone: "ai" as Tone,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="min-w-0">
                <div
                  className={`mx-auto flex h-10 w-10 items-center justify-center rounded-full ${TONE_STYLES[item.tone].bg} ${TONE_STYLES[item.tone].text}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <p className="mt-1 text-sm font-black text-slate-950">{item.value}</p>
                <p className="truncate text-[0.65rem] font-semibold text-slate-500">{item.label}</p>
              </div>
            );
          })}
        </div>
        <div className="mt-auto flex min-w-0 items-center gap-2 rounded-2xl bg-amber-50 px-3 py-1.5">
          <Trophy className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <p className="truncate text-[0.72rem] font-black text-slate-700">
            {td("parent.dashboard.recent", "Recent")}: {data.recentAchievement}
          </p>
        </div>
      </div>
    </DashboardCard>
  );
}

function SmartInsightsCard({
  data,
  onOpenDetail,
}: {
  data: DashboardData;
  onOpenDetail: (detail: DashboardDetail) => void;
}) {
  const td = useT();
  const badge = data.aiProviderLoading
    ? td("parent.dashboard.aiChecking", "Checking")
    : data.aiReady
      ? td("parent.dashboard.ai", "AI")
      : td("parent.dashboard.dataRules", "Data");

  return (
    <DashboardCard
      index={12}
      title={td("parent.dashboard.smartInsights", "Smart Insights")}
      icon={Bot}
      tone="ai"
      badge={badge}
      onClick={() => onOpenDetail("insights")}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <div className="grid min-h-0 grid-cols-2 gap-1.5">
          {data.insights.slice(0, 4).map((insight) => {
            const style = TONE_STYLES[insight.tone];
            return (
              <div
                key={insight.title}
                className={`min-w-0 rounded-2xl border px-2.5 py-2 ${style.bg} ${style.border}`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${style.dot} text-white`}
                  >
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <p className={`truncate text-xs font-black ${style.text}`}>{insight.title}</p>
                </div>
                <p className="mt-0.5 truncate text-[0.72rem] font-medium text-slate-600">
                  {insight.description}
                </p>
              </div>
            );
          })}
        </div>
        <ActionLink>{td("parent.dashboard.viewAllInsights", "View All Insights")}</ActionLink>
      </div>
    </DashboardCard>
  );
}

function DetailRow({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: ReactNode;
  tone?: Tone;
}) {
  return (
    <div
      className={`rounded-2xl border px-3 py-2.5 ${TONE_STYLES[tone].bg} ${TONE_STYLES[tone].border}`}
    >
      <p className="text-[0.68rem] font-bold uppercase text-slate-500">{label}</p>
      <div className={`mt-1 min-w-0 text-sm font-black ${TONE_STYLES[tone].text}`}>{value}</div>
    </div>
  );
}

function DashboardDetailModal({
  detail,
  data,
  onClose,
}: {
  detail: DashboardDetail;
  data: DashboardData;
  onClose: () => void;
}) {
  const td = useT();
  const navigate = useNavigate();

  useEffect(() => {
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const titleMap: Record<DashboardDetail, string> = {
    health: td("parent.dashboard.healthPulse", "Health Pulse"),
    schedule: td("parent.dashboard.todaysJourney", "Today's Journey"),
    upcoming: td("parent.dashboard.whatsNext", "What's Next"),
    achievements: td("parent.dashboard.achievements", "Achievements"),
    insights: td("parent.dashboard.smartInsights", "Smart Insights"),
  };
  const iconMap: Record<DashboardDetail, LucideIcon> = {
    health: HeartPulse,
    schedule: CalendarDays,
    upcoming: Sparkles,
    achievements: Trophy,
    insights: Bot,
  };
  const toneMap: Record<DashboardDetail, Tone> = {
    health: data.selectedHealth ? (data.healthAlerts.length ? "warning" : "success") : "neutral",
    schedule: "ai",
    upcoming: "warning",
    achievements: "warning",
    insights: data.aiReady ? "ai" : "neutral",
  };
  const Icon = iconMap[detail];
  const tone = toneMap[detail];
  const openAiAssistant = () => {
    const params = new URLSearchParams({ prompt: data.aiPrompt });
    if (data.aiReady) {
      params.set("autorun", "1");
    }
    onClose();
    navigate(`/p/ai-assistant/chat?${params.toString()}`);
  };

  const body = (() => {
    if (detail === "health") {
      if (data.errors.health) {
        return (
          <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-5 text-center">
            <AlertTriangle className="mx-auto h-7 w-7 text-red-600" aria-hidden="true" />
            <p className="mt-2 text-sm font-black text-red-700">
              {td("parent.dashboard.healthUnavailable", "Health data could not be loaded.")}
            </p>
          </div>
        );
      }
      const record = data.selectedHealth;
      if (!record) {
        return (
          <EmptyCopy>
            {td("parent.dashboard.noHealthDetail", "No parent-visible medical record is on file.")}
          </EmptyCopy>
        );
      }
      const immunizationEntries = parseImmunizationEntries(record.immunizations_json);

      return (
        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <DetailRow
              label={td("parent.dashboard.allergies", "Allergies")}
              value={
                data.allergyItems.length
                  ? data.allergyItems.join(", ")
                  : td("parent.dashboard.none", "None")
              }
              tone={data.allergyItems.length ? "danger" : "success"}
            />
            <DetailRow
              label={td("parent.dashboard.conditions", "Conditions")}
              value={
                splitField(record.conditions).length
                  ? splitField(record.conditions).join(", ")
                  : td("parent.dashboard.none", "None")
              }
              tone={record.conditions ? "warning" : "success"}
            />
            <DetailRow
              label={td("parent.dashboard.medications", "Medications")}
              value={
                splitField(record.medications).length
                  ? splitField(record.medications).join(", ")
                  : td("parent.dashboard.none", "None")
              }
              tone={record.medications ? "warning" : "success"}
            />
            <DetailRow
              label={td("parent.dashboard.bloodType", "Blood type")}
              value={record.blood_type ?? td("parent.dashboard.notRecorded", "Not recorded")}
            />
            <DetailRow
              label={td("parent.dashboard.vaccinations", "Vaccinations")}
              value={
                immunizationEntries.length
                  ? td("parent.dashboard.vaccinationCount", "{{count}} on file", {
                      count: immunizationEntries.length,
                    })
                  : td("parent.dashboard.notRecorded", "Not recorded")
              }
              tone={immunizationEntries.length ? "success" : "neutral"}
            />
            <DetailRow
              label={td("parent.dashboard.emergencyContact", "Emergency contact")}
              value={record.emergency_contact ?? td("parent.dashboard.notRecorded", "Not recorded")}
            />
            <DetailRow
              label={td("parent.dashboard.lastClinicVisit", "Last clinic visit")}
              value={
                record.last_clinic_visit
                  ? formatShortDate(record.last_clinic_visit, td("parent.dashboard.tbd", "TBD"))
                  : td("parent.dashboard.notRecorded", "Not recorded")
              }
              tone={record.last_clinic_visit ? "success" : "neutral"}
            />
            <DetailRow
              label={td("parent.dashboard.lastUpdated", "Last updated")}
              value={formatShortDate(record.updated_at, td("parent.dashboard.tbd", "TBD"))}
            />
          </div>
          {immunizationEntries.length ? (
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 px-3 py-2.5">
              <p className="text-[0.68rem] font-bold uppercase text-emerald-700">
                {td("parent.dashboard.vaccinationRecord", "Vaccination record")}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {immunizationEntries.map((entry, index) => (
                  <span
                    key={`${entry.name ?? "immunization"}-${index}`}
                    className="rounded-full bg-white px-3 py-1 text-xs font-black text-emerald-800 shadow-sm"
                  >
                    {formatImmunizationEntry(
                      entry,
                      td("parent.dashboard.immunization", "Immunization {{number}}", {
                        number: index + 1,
                      }),
                    )}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
          {record.notes ? (
            <div className="rounded-2xl border border-slate-100 bg-slate-50 px-3 py-2.5">
              <p className="text-[0.68rem] font-bold uppercase text-slate-500">
                {td("parent.dashboard.notes", "Notes")}
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-700">{record.notes}</p>
            </div>
          ) : null}
        </div>
      );
    }

    if (detail === "schedule") {
      if (!data.todaySchedule.length) {
        return (
          <EmptyCopy>
            {td("parent.dashboard.noSchedule", "No timetable is linked for today.")}
          </EmptyCopy>
        );
      }

      return (
        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-3">
            <DetailRow
              label={td("parent.dashboard.currentClass", "Current class")}
              value={
                data.currentClass?.course_name ??
                td("parent.dashboard.notScheduled", "Not scheduled")
              }
              tone="success"
            />
            <DetailRow
              label={td("parent.dashboard.nextClass", "Next class")}
              value={
                data.nextClass?.course_name ?? td("parent.dashboard.notScheduled", "Not scheduled")
              }
              tone="ai"
            />
            <DetailRow
              label={td("parent.dashboard.schoolTiming", "School timing")}
              value={data.schoolTiming}
            />
          </div>
          <div className="space-y-2">
            {data.todaySchedule.map((slot) => {
              const active = data.currentClass?.id === slot.id;
              return (
                <div
                  key={`${slot.id}-${slot.student_id}-detail`}
                  className={`grid grid-cols-[82px_1fr_auto] items-center gap-3 rounded-2xl border px-3 py-2.5 ${active ? "border-emerald-100 bg-emerald-50" : "border-slate-100 bg-white"}`}
                >
                  <span className="text-xs font-black text-slate-500">
                    {formatTime(slot.start_time, "")} - {formatTime(slot.end_time, "")}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-slate-950">
                      {slot.course_name ?? td("parent.dashboard.class", "Class")}
                    </p>
                    <p className="truncate text-xs font-semibold text-slate-500">
                      {slot.teacher_name ?? td("parent.dashboard.teacher", "Teacher")} /{" "}
                      {slot.room ?? td("parent.dashboard.roomNotSet", "Room not set")}
                    </p>
                  </div>
                  <span
                    className={`rounded-xl px-2 py-1 text-[0.65rem] font-black ${active ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}
                  >
                    {active ? td("parent.dashboard.inProgress", "In Progress") : slot.period}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (detail === "upcoming") {
      return (
        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-3">
            <DetailRow
              label={td("parent.dashboard.nextEvent", "Next Event")}
              value={data.upcomingEvents[0]?.title ?? td("parent.dashboard.none", "None")}
              tone="warning"
            />
            <DetailRow
              label={td("parent.dashboard.upcomingExam", "Upcoming Exam")}
              value={data.upcomingExams[0]?.title ?? td("parent.dashboard.none", "None")}
              tone="danger"
            />
            <DetailRow
              label={td("parent.dashboard.countdown", "Countdown")}
              value={data.nextEventCountdown}
              tone="brand"
            />
          </div>
          <div className="grid gap-2 lg:grid-cols-2">
            {[...data.upcomingEvents.slice(0, 3), ...data.upcomingExams.slice(0, 3)]
              .slice(0, 5)
              .map((item) => {
                const isExam = "exam_date" in item;
                const date = isExam ? item.exam_date : item.start_date;
                return (
                  <div
                    key={`${isExam ? "exam" : "event"}-${item.id}`}
                    className="rounded-2xl border border-slate-100 bg-white px-3 py-2.5"
                  >
                    <p className="truncate text-sm font-black text-slate-950">{item.title}</p>
                    <p className="mt-1 text-xs font-semibold text-slate-500">
                      {isExam
                        ? td("parent.dashboard.exam", "Exam")
                        : td("parent.dashboard.event", "Event")}{" "}
                      / {formatShortDate(date, td("parent.dashboard.tbd", "TBD"))}
                    </p>
                  </div>
                );
              })}
          </div>
          <DetailRow
            label={td("parent.dashboard.parentMeeting", "Parent Meeting")}
            value={data.nextMeetingLabel}
            tone="brand"
          />
        </div>
      );
    }

    if (detail === "insights") {
      return (
        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            {data.insights.map((insight) => {
              const style = TONE_STYLES[insight.tone];
              return (
                <div
                  key={insight.title}
                  className={`rounded-2xl border px-3 py-2.5 ${style.bg} ${style.border}`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl ${style.dot} text-white`}
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <p className={`min-w-0 truncate text-sm font-black ${style.text}`}>
                      {insight.title}
                    </p>
                  </div>
                  <p className="mt-2 text-xs font-semibold leading-5 text-slate-600">
                    {insight.description}
                  </p>
                </div>
              );
            })}
          </div>
          <div
            className={`rounded-2xl border px-3 py-3 ${data.aiReady ? "border-violet-100 bg-violet-50" : "border-slate-100 bg-slate-50"}`}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p
                  className={`text-sm font-black ${data.aiReady ? "text-violet-800" : "text-slate-700"}`}
                >
                  {data.aiProviderLoading
                    ? td("parent.dashboard.aiChecking", "Checking")
                    : data.aiReady
                      ? td("parent.dashboard.aiAssistantReady", "AI assistant ready")
                      : td("parent.dashboard.dataRulesActive", "Data rules active")}
                </p>
                <p className="mt-1 text-xs font-semibold leading-5 text-slate-600">
                  {data.aiReady
                    ? td(
                        "parent.dashboard.aiReadyDetail",
                        "The assistant can use this live dashboard context.",
                      )
                    : td(
                        "parent.dashboard.dataRulesDetail",
                        "Insights are derived from attendance, academic, health, finance, and schedule records.",
                      )}
                </p>
              </div>
              <button
                type="button"
                onClick={openAiAssistant}
                disabled={data.aiProviderLoading}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-2xl bg-violet-600 px-4 text-xs font-black text-white shadow-sm transition hover:bg-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/35 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
              >
                <Bot className="h-4 w-4" aria-hidden="true" />
                {td("parent.dashboard.openAiAssistant", "Open AI Assistant")}
              </button>
            </div>
          </div>
        </div>
      );
    }

    const achievementRows = [
      ...data.selectedCertificates.map((certificate) => ({
        id: `certificate-${certificate.id}`,
        title: certificate.title,
        meta: `${td("parent.dashboard.certificate", "Certificate")} / ${formatShortDate(certificate.issue_date, td("parent.dashboard.tbd", "TBD"))}`,
      })),
      ...data.selectedBadges.map((badge) => ({
        id: `badge-${badge.id}`,
        title: badge.badge_name,
        meta: `${td("parent.dashboard.badge", "Badge")} / ${formatShortDate(badge.created_at, td("parent.dashboard.tbd", "TBD"))}`,
      })),
    ];

    return achievementRows.length ? (
      <div className="grid gap-2 sm:grid-cols-2">
        {achievementRows.map((achievement) => (
          <div
            key={achievement.id}
            className="rounded-2xl border border-amber-100 bg-amber-50 px-3 py-2.5"
          >
            <p className="truncate text-sm font-black text-slate-950">{achievement.title}</p>
            <p className="mt-1 truncate text-xs font-semibold text-amber-700">{achievement.meta}</p>
          </div>
        ))}
      </div>
    ) : (
      <EmptyCopy>{td("parent.dashboard.noAchievementsYet", "None recorded")}</EmptyCopy>
    );
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-3 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="parent-dashboard-detail-title"
      onClick={onClose}
    >
      <div
        className="max-h-[86vh] w-full max-w-3xl overflow-hidden rounded-[20px] border border-white/70 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.22)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl ${TONE_STYLES[tone].bg} ${TONE_STYLES[tone].text}`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="parent-dashboard-detail-title"
                className="truncate text-base font-black text-slate-950"
              >
                {titleMap[detail]}
              </h2>
              <p className="truncate text-xs font-semibold text-slate-500">
                {data.selectedChild?.name ??
                  td("parent.dashboard.noLinkedChildren", "No linked children")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-slate-50 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/35"
            aria-label={td("parent.dashboard.closeDetails", "Close details")}
          >
            <XCircle className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="max-h-[calc(86vh-68px)] overflow-y-auto p-4">{body}</div>
      </div>
    </div>
  );
}

function Overview() {
  const data = useDashboardData();
  const [detail, setDetail] = useState<DashboardDetail | null>(null);
  const closeDetail = useCallback(() => setDetail(null), []);
  const openDetail = useCallback((nextDetail: DashboardDetail) => setDetail(nextDetail), []);

  return (
    <motion.div
      id="dashboard-content"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className="h-full overflow-hidden bg-[#f6f8fc]"
    >
      <div className="flex h-full min-h-0 flex-col gap-2 p-2">
        {data.children.length > 1 ? <DashboardHeader data={data} /> : null}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 overflow-y-auto pb-1 sm:grid-cols-4 sm:grid-rows-3 sm:overflow-hidden">
          <StudentSnapshotCard data={data} />
          <HealthPulseCard data={data} onOpenDetail={openDetail} />
          <PresenceCard data={data} />
          <AcademicScoreCard data={data} />
          <LearningTasksCard data={data} />
          <CommunicationHubCard data={data} />
          <TodayJourneyCard data={data} onOpenDetail={openDetail} />
          <WhatsNextCard data={data} onOpenDetail={openDetail} />
          <FinanceCenterCard data={data} />
          <TransportLiveCard data={data} />
          <AchievementsCard data={data} onOpenDetail={openDetail} />
          <SmartInsightsCard data={data} onOpenDetail={openDetail} />
        </div>
        {detail ? <DashboardDetailModal detail={detail} data={data} onClose={closeDetail} /> : null}
      </div>
    </motion.div>
  );
}

const componentMap: Record<string, ComponentType> = {
  overview: Overview,
};

export default function ParentDashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/p/dashboard/overview", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
