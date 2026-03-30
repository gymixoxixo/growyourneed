import { Bell, Megaphone, Pin, Sparkles, Users } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { StudentAnnouncement } from "../../../hooks/student/useStudentAnnouncements";
import { useStudentAnnouncements } from "../../../hooks/student/useStudentAnnouncements";

// â”€â”€ helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function isToday(dateStr: string): boolean {
  const d = new Date(dateStr);
  const now = new Date();
  return d.toDateString() === now.toDateString();
}

function timeSince(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// â”€â”€ priority config â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface PriorityCfg {
  border: string;
  iconBg: string;
  iconText: string;
  badge: string;
  badgeText: string;
}

const PRIORITY: Record<string, PriorityCfg> = {
  urgent: {
    border: "border-l-red-500",
    iconBg: "bg-red-50",
    iconText: "text-red-500",
    badge: "bg-red-100",
    badgeText: "text-red-700",
  },
  high: {
    border: "border-l-amber-500",
    iconBg: "bg-amber-50",
    iconText: "text-amber-500",
    badge: "bg-amber-100",
    badgeText: "text-amber-700",
  },
  normal: {
    border: "border-l-indigo-400",
    iconBg: "bg-indigo-50",
    iconText: "text-indigo-500",
    badge: "bg-indigo-100",
    badgeText: "text-indigo-700",
  },
  low: {
    border: "border-l-gray-300",
    iconBg: "bg-gray-50",
    iconText: "text-gray-400",
    badge: "bg-gray-100",
    badgeText: "text-gray-600",
  },
};

const AUDIENCE_COLORS: Record<string, string> = {
  all: "bg-purple-50 text-purple-700",
  students: "bg-sky-50 text-sky-700",
  parents: "bg-emerald-50 text-emerald-700",
  teachers: "bg-orange-50 text-orange-700",
};

// â”€â”€ announcement card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function AnnouncementCard({ ann }: { ann: StudentAnnouncement }) {
  const priority =
    (ann as StudentAnnouncement & { priority?: string }).priority ?? "normal";
  const pinned = (ann as StudentAnnouncement & { pinned?: number }).pinned;
  const cfg = PRIORITY[priority] ?? PRIORITY.normal;
  const fresh = isToday(ann.created_at);

  return (
    <div
      className={`relative bg-white border border-gray-100 border-l-4 ${cfg.border} rounded-2xl p-5 hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 overflow-hidden`}
    >
      {/* Pinned indicator */}
      {pinned ? (
        <div className="absolute top-3 inset-e-3">
          <Pin className="w-3.5 h-3.5 text-amber-400 fill-amber-300" />
        </div>
      ) : null}

      <div className="flex items-start gap-3">
        {/* Icon */}
        <div
          className={`w-10 h-10 rounded-xl ${cfg.iconBg} flex items-center justify-center shrink-0`}
        >
          <Megaphone className={`w-5 h-5 ${cfg.iconText}`} />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 pe-4">
          {/* Title row */}
          <div className="flex items-start gap-2 flex-wrap mb-1">
            <h2 className="text-sm font-bold text-gray-900 leading-snug">
              {ann.title}
            </h2>
            {fresh && (
              <span className="inline-flex items-center gap-0.5 bg-indigo-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0">
                <Sparkles className="w-2.5 h-2.5" />
                NEW
              </span>
            )}
          </div>

          {/* Body */}
          <p className="text-sm text-gray-600 leading-relaxed line-clamp-3 mt-1">
            {ann.content}
          </p>

          {/* Footer */}
          <div className="flex items-center gap-2 mt-3 flex-wrap">
            {ann.author_name && (
              <span className="text-xs text-gray-400">
                By {ann.author_name}
              </span>
            )}
            <span className="text-xs text-gray-300">·</span>
            <span className="text-xs text-gray-400">
              {timeSince(ann.created_at)}
            </span>

            {/* Audience badge */}
            <span
              className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full capitalize ${AUDIENCE_COLORS[ann.target_audience] ?? "bg-gray-50 text-gray-600"}`}
            >
              <Users className="w-3 h-3" />
              {ann.target_audience}
            </span>

            {/* Priority badge */}
            {priority !== "normal" && (
              <span
                className={`text-xs font-semibold px-2 py-0.5 rounded-full capitalize ${cfg.badge} ${cfg.badgeText}`}
              >
                {priority}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-white border border-gray-100 border-l-4 border-l-gray-100 rounded-2xl p-5 animate-pulse">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 bg-gray-100 rounded-xl shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-4 bg-gray-100 rounded w-2/3" />
          <div className="h-3 bg-gray-100 rounded w-full" />
          <div className="h-3 bg-gray-100 rounded w-3/4" />
        </div>
      </div>
    </div>
  );
}

// â”€â”€ sub-pages â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

type FilterAudience = "all" | "students" | "parents" | "teachers";

function Feed() {
  const { data: announcements, isLoading } = useStudentAnnouncements();
  const [audience, setAudience] = useState<FilterAudience>("all");

  const filtered = useMemo(() => {
    const list = announcements ?? [];
    if (audience === "all") return list;
    return list.filter((a) => a.target_audience === audience);
  }, [announcements, audience]);

  const todayCount = (announcements ?? []).filter((a) =>
    isToday(a.created_at),
  ).length;
  const pinnedCount = (announcements ?? []).filter(
    (a) => (a as StudentAnnouncement & { pinned?: number }).pinned,
  ).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-pink-500 rounded-xl flex items-center justify-center shadow-sm">
            <Bell className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">Announcements</h1>
            <p className="text-xs text-gray-400 mt-0.5">
              {announcements?.length ?? 0} total
            </p>
          </div>
        </div>

        {/* Stats strip */}
        <div className="grid grid-cols-3 gap-3">
          {[
            {
              label: "Total",
              value: announcements?.length ?? 0,
              icon: <Megaphone className="w-4 h-4 text-pink-500" />,
              bg: "bg-pink-50",
            },
            {
              label: "Today",
              value: todayCount,
              icon: <Sparkles className="w-4 h-4 text-indigo-500" />,
              bg: "bg-indigo-50",
            },
            {
              label: "Pinned",
              value: pinnedCount,
              icon: <Pin className="w-4 h-4 text-amber-500" />,
              bg: "bg-amber-50",
            },
          ].map((s) => (
            <div
              key={s.label}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-3"
            >
              <div
                className={`w-8 h-8 ${s.bg} rounded-xl flex items-center justify-center shrink-0`}
              >
                {s.icon}
              </div>
              <div>
                <p className="text-xl font-bold text-gray-900">{s.value}</p>
                <p className="text-xs text-gray-400">{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Audience filter chips */}
        <div className="flex flex-wrap gap-2">
          {(["all", "students", "parents", "teachers"] as FilterAudience[]).map(
            (f) => (
              <button
                key={f}
                onClick={() => setAudience(f)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  audience === f
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                {f}
              </button>
            ),
          )}
        </div>

        {/* Cards */}
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center">
            <Megaphone className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500">
              No announcements
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Check back later for updates
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((ann: StudentAnnouncement) => (
              <AnnouncementCard key={ann.id} ann={ann} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

// â”€â”€ router â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const componentMap: Record<string, React.ComponentType> = {
  feed: Feed,
};

export default function StudentAnnouncements() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/s/announcements/feed", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
