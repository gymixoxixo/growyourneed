import {
  Bell,
  CalendarDays,
  Megaphone,
  PenSquare,
  Trash2,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import {
  useDeleteTeacherAnnouncement,
  useTeacherAnnouncements,
} from "../../../../hooks/teacher/useTeacherAnnouncements";
import type {
  Announcement,
  AnnouncementAudience,
  AnnouncementPriority,
} from "../../../../types";

// â”€â”€ helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const PRIORITY_META: Record<
  AnnouncementPriority,
  { bg: string; text: string; dot: string; border: string; glow: string }
> = {
  urgent: {
    bg: "bg-red-50",
    text: "text-red-700",
    dot: "bg-red-400",
    border: "border-red-200",
    glow: "border-l-red-400",
  },
  high: {
    bg: "bg-amber-50",
    text: "text-amber-700",
    dot: "bg-amber-400",
    border: "border-amber-200",
    glow: "border-l-amber-400",
  },
  normal: {
    bg: "bg-indigo-50",
    text: "text-indigo-700",
    dot: "bg-indigo-400",
    border: "border-indigo-200",
    glow: "border-l-indigo-400",
  },
  low: {
    bg: "bg-gray-100",
    text: "text-gray-600",
    dot: "bg-gray-400",
    border: "border-gray-200",
    glow: "border-l-gray-300",
  },
};

const AUDIENCE_META: Record<
  AnnouncementAudience,
  { label: string; bg: string; text: string }
> = {
  all: { label: "Everyone", bg: "bg-purple-50", text: "text-purple-700" },
  students: { label: "Students", bg: "bg-blue-50", text: "text-blue-700" },
  parents: { label: "Parents", bg: "bg-green-50", text: "text-green-700" },
  teachers: { label: "Teachers", bg: "bg-indigo-50", text: "text-indigo-700" },
  staff: { label: "Staff", bg: "bg-amber-50", text: "text-amber-700" },
};

function timeAgo(dt: string | undefined | null): string {
  if (!dt) return "";
  const diff = Date.now() - new Date(dt).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 60) return `${min}m ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(dt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function isToday(dt: string | undefined | null): boolean {
  if (!dt) return false;
  const d = new Date(dt);
  const now = new Date();
  return (
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear()
  );
}

// â”€â”€ announcement card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface CardProps {
  ann: Announcement;
  onDelete: (id: string) => void;
}

function AnnouncementCard({ ann, onDelete }: CardProps) {
  const priority = ann.priority || "normal";
  const audience = ann.target_audience || "all";
  const meta = PRIORITY_META[priority] ?? PRIORITY_META.normal;
  const aud = AUDIENCE_META[audience] ?? AUDIENCE_META.all;
  const todayBadge = isToday(ann.created_at);

  return (
    <article
      className={`relative bg-white border-l-4 ${meta.glow} border border-gray-100 rounded-2xl p-5 hover:shadow-md transition-all duration-200 group`}
    >
      {/* Today badge */}
      {todayBadge && (
        <span className="absolute top-3 inset-e-3 text-[10px] font-bold bg-indigo-600 text-white px-1.5 py-0.5 rounded-full">
          NEW
        </span>
      )}

      {/* Top row */}
      <div className="flex items-start gap-3">
        <div
          className={`w-9 h-9 ${meta.bg} rounded-xl flex items-center justify-center shrink-0`}
        >
          <Megaphone className={`w-4 h-4 ${meta.text}`} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-0.5">
            <h3 className="text-sm font-bold text-gray-900 leading-snug truncate">
              {ann.title}
            </h3>
          </div>
          <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">
            {ann.content}
          </p>
        </div>
      </div>

      {/* Badges + meta row */}
      <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-50">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${meta.bg} ${meta.text}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
            {priority.charAt(0).toUpperCase() + priority.slice(1)}
          </span>
          <span
            className={`flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${aud.bg} ${aud.text}`}
          >
            <Users className="w-2.5 h-2.5" />
            {aud.label}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <span className="text-xs text-gray-400 flex items-center gap-1">
            <CalendarDays className="w-3 h-3" />
            {timeAgo(ann.created_at)}
          </span>
          <button
            onClick={() => onDelete(ann.id)}
            aria-label={`Delete announcement ${ann.title}`}
            className="ms-2 p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer opacity-0 group-hover:opacity-100"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-5 animate-pulse space-y-3">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 bg-gray-100 rounded-xl shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-4 bg-gray-100 rounded w-2/3" />
          <div className="h-3 bg-gray-100 rounded w-full" />
          <div className="h-3 bg-gray-100 rounded w-3/4" />
        </div>
      </div>
      <div className="h-3 bg-gray-50 rounded w-1/3" />
    </div>
  );
}

// â”€â”€ page â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

type AudFilter = AnnouncementAudience;

export default function AnnounceFeed() {
  const navigate = useNavigate();
  const {
    data: announcements,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useTeacherAnnouncements();
  const deleteAnn = useDeleteTeacherAnnouncement();
  const [audFilter, setAudFilter] = useState<AudFilter>("all");
  const [search, setSearch] = useState("");

  const list = useMemo(() => {
    let items = announcements ?? [];
    if (audFilter !== "all") {
      items = items.filter((a) => a.target_audience === audFilter);
    }
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.content.toLowerCase().includes(q),
      );
    }
    return [...items].sort(
      (a, b) =>
        new Date(b.created_at ?? "").getTime() -
        new Date(a.created_at ?? "").getTime(),
    );
  }, [announcements, audFilter, search]);

  const stats = useMemo(() => {
    const all = announcements ?? [];
    return {
      total: all.length,
      today: all.filter((a) => isToday(a.created_at)).length,
      published: all.filter((a) => a.status === "published").length,
    };
  }, [announcements]);

  function handleDelete(id: string) {
    deleteAnn.mutate(id, {
      onSuccess: () => toast.success("Announcement deleted"),
      onError: () => toast.error("Delete failed"),
    });
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-pink-500 rounded-xl flex items-center justify-center shadow-sm">
              <Megaphone className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Announcements Feed
              </h1>
              <p className="text-xs text-gray-400 mt-0.5">
                Broadcast important messages
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate("../create")}
            className="flex items-center gap-2 px-4 py-2 bg-pink-500 hover:bg-pink-600 text-white rounded-xl text-sm font-medium transition-colors"
          >
            <PenSquare className="w-4 h-4" /> New
          </button>
        </div>

        {/* Stats strip */}
        <div className="grid grid-cols-3 gap-3">
          {[
            {
              label: "Total",
              value: stats.total,
              icon: <Megaphone className="w-4 h-4 text-pink-500" />,
              bg: "bg-pink-50",
            },
            {
              label: "Today",
              value: stats.today,
              icon: <Bell className="w-4 h-4 text-indigo-500" />,
              bg: "bg-indigo-50",
            },
            {
              label: "Published",
              value: stats.published,
              icon: <Users className="w-4 h-4 text-emerald-500" />,
              bg: "bg-emerald-50",
            },
          ].map((s) => (
            <div
              key={s.label}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-3"
            >
              <div
                className={`w-9 h-9 ${s.bg} rounded-xl flex items-center justify-center shrink-0`}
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

        {/* Toolbar */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-3 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-45">
            <Bell className="absolute inset-y-0 inset-s-3 my-auto w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search announcements…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full ps-9 pe-3 py-2 text-sm bg-gray-50 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-pink-400/30"
            />
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {(
              ["all", "students", "parents", "teachers", "staff"] as AudFilter[]
            ).map((a) => (
              <button
                key={a}
                onClick={() => setAudFilter(a)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium capitalize transition-colors cursor-pointer ${audFilter === a ? "bg-pink-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
              >
                {a === "all" ? "All" : AUDIENCE_META[a].label}
              </button>
            ))}
          </div>
        </div>

        {/* Feed */}
        {isError ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-red-100">
            <Megaphone className="w-10 h-10 text-red-200 mx-auto mb-3" />
            <p className="text-gray-700 font-semibold">
              Announcements could not be loaded
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Retry when the school announcements service is reachable.
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-pink-500 text-white rounded-xl text-sm font-semibold hover:bg-pink-600 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {isFetching ? "Retrying..." : "Retry"}
            </button>
          </div>
        ) : isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : list.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
            <Megaphone className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">No announcements</p>
            <p className="text-xs text-gray-400 mt-1">
              {search || audFilter !== "all"
                ? "Try adjusting your filters"
                : "Create your first announcement"}
            </p>
            {!search && audFilter === "all" && (
              <button
                onClick={() => navigate("../create")}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-pink-500 text-white rounded-xl text-sm font-semibold hover:bg-pink-600 transition-colors cursor-pointer"
              >
                <PenSquare className="w-4 h-4" /> Create
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {list.map((a) => (
              <AnnouncementCard key={a.id} ann={a} onDelete={handleDelete} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
