import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Hash,
  Info,
  MapPin,
  Phone,
  Plus,
  Users,
  Video,
} from "lucide-react";
import { motion } from "motion/react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import {
  useTeacherMeetings,
  useUpdateTeacherMeeting,
  type TeacherMeeting,
} from "../../../../hooks/teacher/useTeacherMeetings";
import { getSafeHttpUrl } from "../../../../../shared/platform";

// ── helpers ──────────────────────────────────────────────────────────────────

type MeetingType = TeacherMeeting["meeting_type"];

const TYPE_META: Record<
  MeetingType,
  {
    icon: React.ReactNode;
    bg: string;
    text: string;
    border: string;
    gradient: string;
  }
> = {
  video: {
    icon: <Video className="w-5 h-5" />,
    bg: "bg-indigo-100",
    text: "text-indigo-600",
    border: "border-indigo-200",
    gradient: "from-indigo-50",
  },
  phone: {
    icon: <Phone className="w-5 h-5" />,
    bg: "bg-amber-100",
    text: "text-amber-600",
    border: "border-amber-200",
    gradient: "from-amber-50",
  },
  "in-person": {
    icon: <Users className="w-5 h-5" />,
    bg: "bg-emerald-100",
    text: "text-emerald-600",
    border: "border-emerald-200",
    gradient: "from-emerald-50",
  },
};

function formatMeetingDate(date: string | undefined, time: string | undefined) {
  if (!date) return null;
  const d = new Date(date);
  const dateStr = d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  return time ? `${dateStr} · ${time}` : dateStr;
}

function isToday(date: string | undefined) {
  if (!date) return false;
  const d = new Date(date);
  const now = new Date();
  return d.toDateString() === now.toDateString();
}

function isTomorrow(date: string | undefined) {
  if (!date) return false;
  const d = new Date(date);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return d.toDateString() === tomorrow.toDateString();
}

function dateBadge(date: string | undefined) {
  if (isToday(date)) return { label: "Today", cls: "bg-red-100 text-red-600" };
  if (isTomorrow(date))
    return { label: "Tomorrow", cls: "bg-amber-100 text-amber-600" };
  return null;
}

function avatarColor(name: string) {
  const n = (name ?? "").split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  const COLORS = [
    "bg-indigo-500",
    "bg-violet-500",
    "bg-blue-500",
    "bg-emerald-500",
    "bg-rose-500",
    "bg-teal-500",
  ];
  return COLORS[n % COLORS.length];
}

// ── meeting card ──────────────────────────────────────────────────────────────

interface MeetingCardProps {
  meeting: TeacherMeeting;
  onMarkDone: () => void;
  isUpdating: boolean;
}

function MeetingCard({ meeting: m, onMarkDone, isUpdating }: MeetingCardProps) {
  const meta = TYPE_META[m.meeting_type] ?? TYPE_META["in-person"];
  const dateInfo = formatMeetingDate(
    m.meeting_date ?? undefined,
    m.start_time ?? undefined,
  );
  const badge = dateBadge(m.meeting_date ?? undefined);
  const safeVideoLink = getSafeHttpUrl(m.video_link);
  const videoLinkUnavailable = Boolean(m.video_link && !safeVideoLink);

  return (
    <div
      className={`relative bg-linear-to-br ${meta.gradient} to-white border ${meta.border} rounded-2xl p-5 flex flex-col gap-4 hover:shadow-md transition-all duration-200`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`w-11 h-11 ${meta.bg} ${meta.text} rounded-xl flex items-center justify-center shrink-0`}
          >
            {meta.icon}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-semibold text-gray-900 text-sm">{m.title}</h3>
              {badge && (
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded-full ${badge.cls}`}
                >
                  {badge.label}
                </span>
              )}
            </div>
            {m.with_name && (
              <div className="flex items-center gap-1.5 mt-1">
                <div
                  className={`w-5 h-5 ${avatarColor(m.with_name)} rounded-full flex items-center justify-center`}
                >
                  <span className="text-white text-xs font-bold">
                    {m.with_name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <span className="text-xs text-gray-500">{m.with_name}</span>
              </div>
            )}
          </div>
        </div>

        {/* Join button */}
        {safeVideoLink && m.meeting_type === "video" && (
          <a
            href={safeVideoLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 text-white rounded-xl text-xs font-semibold hover:bg-indigo-700 transition-colors shrink-0"
          >
            <ExternalLink className="w-3 h-3" />
            Join
          </a>
        )}
        {videoLinkUnavailable && m.meeting_type === "video" && (
          <span
            data-testid="teacher-meeting-link-unavailable"
            className="flex items-center gap-1.5 px-3 py-2 bg-amber-50 text-amber-700 rounded-xl text-xs font-semibold shrink-0"
          >
            <AlertTriangle className="w-3 h-3" />
            Link unavailable
          </span>
        )}
      </div>

      {/* Meeting details row */}
      <div className="flex flex-wrap gap-3 text-xs text-gray-500">
        {dateInfo && (
          <span className="flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-gray-400" />
            {dateInfo}
          </span>
        )}
        {m.duration_minutes && (
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-gray-400" />
            {m.duration_minutes} min
          </span>
        )}
        {m.location && (
          <span className="flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-gray-400" />
            {m.location}
          </span>
        )}
        <span
          className={`flex items-center gap-1 px-2 py-0.5 rounded-full font-medium capitalize ${meta.bg} ${meta.text}`}
        >
          {m.meeting_type}
        </span>
      </div>

      {/* Notes */}
      {m.notes && (
        <div className="flex items-start gap-2 text-xs text-gray-500 bg-white/80 rounded-xl p-2.5 border border-white">
          <Info className="w-3.5 h-3.5 mt-0.5 text-gray-400 shrink-0" />
          <span className="line-clamp-2">{m.notes}</span>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between pt-3 border-t border-white/60">
        <span
          className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
            m.status === "completed"
              ? "bg-emerald-50 text-emerald-600"
              : m.status === "cancelled"
                ? "bg-red-50 text-red-600"
                : "bg-blue-50 text-blue-600"
          }`}
        >
          {m.status}
        </span>
        {m.status !== "completed" && (
          <button
            onClick={onMarkDone}
            disabled={isUpdating}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 bg-white text-gray-600 rounded-xl text-xs font-medium hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Mark Done
          </button>
        )}
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-5 flex flex-col gap-4 animate-pulse">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 bg-gray-100 rounded-xl shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-4 bg-gray-100 rounded w-3/4" />
          <div className="h-3 bg-gray-100 rounded w-1/2" />
        </div>
      </div>
      <div className="flex gap-3">
        <div className="h-3 bg-gray-100 rounded w-24" />
        <div className="h-3 bg-gray-100 rounded w-20" />
      </div>
    </div>
  );
}

// ── page ─────────────────────────────────────────────────────────────────────

export default function UpcomingMeetings() {
  const navigate = useNavigate();
  const { data: meetings = [], isLoading } = useTeacherMeetings({
    upcoming: true,
  });
  const { data: allMeetings = [] } = useTeacherMeetings();
  const updateMeeting = useUpdateTeacherMeeting();

  const markCompleted = async (id: string) => {
    try {
      await updateMeeting.mutateAsync({ id, status: "completed" });
      toast.success("Meeting marked as completed");
    } catch {
      toast.error("Failed to update meeting");
    }
  };

  const todayCount = meetings.filter((m) =>
    isToday(m.meeting_date ?? undefined),
  ).length;
  const completedCount = (allMeetings as TeacherMeeting[]).filter(
    (m) => m.status === "completed",
  ).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto space-y-5">
        {/* ── Header ── */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-teal-500 rounded-xl flex items-center justify-center shadow-sm">
              <Calendar className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Upcoming Meetings
              </h1>
              <p className="text-xs text-gray-400 mt-0.5">
                {isLoading ? "Loading…" : `${meetings.length} scheduled`}
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate("/t/meetings/schedule")}
            className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Schedule
          </button>
        </div>

        {/* ── Stats strip ── */}
        <div className="grid grid-cols-3 gap-3">
          {[
            {
              label: "Upcoming",
              value: meetings.length,
              icon: <Hash className="w-4 h-4 text-indigo-400" />,
              color: "text-indigo-600",
            },
            {
              label: "Today",
              value: todayCount,
              icon: <Calendar className="w-4 h-4 text-red-400" />,
              color: "text-red-600",
            },
            {
              label: "Completed",
              value: completedCount,
              icon: <CheckCircle2 className="w-4 h-4 text-emerald-400" />,
              color: "text-emerald-600",
            },
          ].map((s) => (
            <div
              key={s.label}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4"
            >
              <div className="flex items-center gap-2 mb-1">
                {s.icon}
                <p className="text-xs text-gray-400">{s.label}</p>
              </div>
              <p className={`text-2xl font-bold ${s.color}`}>
                {isLoading ? "—" : s.value}
              </p>
            </div>
          ))}
        </div>

        {/* ── Meeting cards ── */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[...Array(4)].map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : meetings.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-16 text-center">
            <Calendar className="w-12 h-12 text-gray-200 mx-auto mb-4" />
            <p className="text-gray-500 font-medium">No upcoming meetings</p>
            <p className="text-sm text-gray-400 mt-1">
              Schedule your first meeting
            </p>
            <button
              onClick={() => navigate("/t/meetings/schedule")}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Schedule Meeting
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(meetings as TeacherMeeting[]).map((meeting) => (
              <MeetingCard
                key={meeting.id}
                meeting={meeting}
                onMarkDone={() => markCompleted(meeting.id)}
                isUpdating={updateMeeting.isPending}
              />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
