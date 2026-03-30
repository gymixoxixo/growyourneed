import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Clock,
  MessageSquare,
  Plus,
  Search,
  Shield,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  useTeacherBehaviorLog,
  type DisciplineRecord,
} from "../../../../hooks/teacher/useTeacherBehavior";

// â”€â”€ helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

type CategoryKey = "negative" | "positive" | "neutral";

const CATEGORY_META: Record<
  CategoryKey,
  { label: string; bg: string; text: string; dot: string; border: string }
> = {
  negative: {
    label: "Incident",
    bg: "bg-red-50",
    text: "text-red-700",
    dot: "bg-red-400",
    border: "border-red-200",
  },
  positive: {
    label: "Positive",
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    dot: "bg-emerald-400",
    border: "border-emerald-200",
  },
  neutral: {
    label: "Note",
    bg: "bg-blue-50",
    text: "text-blue-700",
    dot: "bg-blue-400",
    border: "border-blue-200",
  },
};

const INCIDENT_ICONS: Record<string, string> = {
  classroom: "ðŸ“š",
  behavioral: "âš ï¸",
  attendance: "ðŸ•",
  academic: "ðŸ“",
  positive: "â­",
  general: "ðŸ“‹",
};

const STATUS_META: Record<string, { label: string; bg: string; text: string }> =
  {
    open: { label: "Open", bg: "bg-amber-50", text: "text-amber-700" },
    resolved: {
      label: "Resolved",
      bg: "bg-emerald-50",
      text: "text-emerald-700",
    },
    pending: { label: "Pending", bg: "bg-blue-50", text: "text-blue-700" },
  };

function categoryOf(record: DisciplineRecord): CategoryKey {
  const cat = record.category?.toLowerCase() ?? "";
  if (cat === "positive") return "positive";
  if (cat === "neutral" || cat === "note") return "neutral";
  return "negative";
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function avatarColor(id: string) {
  const n = id.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  const COLORS = [
    "bg-indigo-500",
    "bg-violet-500",
    "bg-blue-500",
    "bg-emerald-500",
    "bg-amber-500",
    "bg-rose-500",
  ];
  return COLORS[n % COLORS.length];
}

// â”€â”€ incident card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface IncidentCardProps {
  record: DisciplineRecord;
}

function IncidentCard({ record: r }: IncidentCardProps) {
  const cat = categoryOf(r);
  const meta = CATEGORY_META[cat];
  const statusMeta = STATUS_META[r.status] ?? STATUS_META.open;
  const emoji = INCIDENT_ICONS[r.incident_type?.toLowerCase() ?? ""] ?? "ðŸ“‹";

  return (
    <div
      className={`relative bg-white border ${meta.border} rounded-2xl p-5 flex flex-col gap-3 hover:shadow-md transition-all duration-200 hover:-translate-y-0.5`}
    >
      <div
        className={`absolute top-0 inset-x-0 h-1 rounded-t-2xl ${meta.dot}`}
      />
      <div className="flex items-start justify-between gap-2 pt-1">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-9 h-9 ${meta.bg} rounded-xl flex items-center justify-center text-lg shrink-0`}
          >
            {emoji}
          </div>
          <span
            className={`flex items-center gap-1 w-fit px-2 py-0.5 rounded-full text-xs font-medium ${meta.bg} ${meta.text}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
            {meta.label}
          </span>
        </div>
        <span
          className={`text-xs font-medium px-2 py-0.5 rounded-full ${statusMeta.bg} ${statusMeta.text} shrink-0`}
        >
          {statusMeta.label}
        </span>
      </div>
      <div>
        <h3 className="font-semibold text-gray-900 text-sm">{r.title}</h3>
        <p className="text-xs text-gray-400 capitalize mt-0.5">
          {r.incident_type} · {r.category}
        </p>
      </div>
      {r.description && (
        <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed bg-gray-50 rounded-lg p-2.5">
          {r.description}
        </p>
      )}
      <div className="flex items-center justify-between pt-2 border-t border-gray-100">
        <div className="flex items-center gap-1.5">
          <div
            className={`w-6 h-6 ${avatarColor(r.student_id)} rounded-lg flex items-center justify-center`}
          >
            <span className="text-white text-xs font-bold">S</span>
          </div>
          <span className="text-xs text-gray-500 font-medium">
            {r.student_id.slice(0, 8)}…
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-400">
          {r.parent_notified === 1 && (
            <span className="flex items-center gap-1 text-blue-500">
              <Bell className="w-3 h-3" /> Notified
            </span>
          )}
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {formatDate(r.date || r.created_at)}
          </span>
        </div>
      </div>
      {r.action_taken && (
        <div className="flex items-start gap-2 bg-emerald-50 rounded-xl p-2.5 text-xs text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span className="line-clamp-1">{r.action_taken}</span>
        </div>
      )}
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-5 flex flex-col gap-3 animate-pulse">
      <div className="h-1 rounded-t-2xl bg-gray-100 -mx-5 -mt-5 mb-1" />
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 bg-gray-100 rounded-xl" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 bg-gray-100 rounded w-2/3" />
          <div className="h-3 bg-gray-100 rounded w-1/3" />
        </div>
      </div>
      <div className="h-12 bg-gray-50 rounded-lg" />
    </div>
  );
}

// â”€â”€ filter tabs â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const FILTER_TABS: Array<{ key: CategoryKey | "all"; label: string }> = [
  { key: "all", label: "All" },
  { key: "negative", label: "Incidents" },
  { key: "positive", label: "Positive" },
  { key: "neutral", label: "Notes" },
];

// â”€â”€ page â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export default function BehaviorLog() {
  const navigate = useNavigate();
  const { data: records, isLoading } = useTeacherBehaviorLog();
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState<CategoryKey | "all">("all");

  const list = useMemo(() => {
    let items = (records as DisciplineRecord[] | undefined) ?? [];
    if (filterCat !== "all")
      items = items.filter((r) => categoryOf(r) === filterCat);
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          (r.description ?? "").toLowerCase().includes(q),
      );
    }
    return [...items].sort(
      (a, b) =>
        new Date(b.date || b.created_at).getTime() -
        new Date(a.date || a.created_at).getTime(),
    );
  }, [records, filterCat, search]);

  const stats = useMemo(() => {
    const all = (records as DisciplineRecord[] | undefined) ?? [];
    return {
      total: all.length,
      incidents: all.filter((r) => categoryOf(r) === "negative").length,
      positive: all.filter((r) => categoryOf(r) === "positive").length,
      resolved: all.filter((r) => r.status === "resolved").length,
    };
  }, [records]);

  const STAT_TILES = [
    {
      label: "Total Records",
      value: stats.total,
      icon: <Shield className="w-4 h-4 text-amber-500" />,
      bg: "bg-amber-50",
    },
    {
      label: "Incidents",
      value: stats.incidents,
      icon: <AlertCircle className="w-4 h-4 text-red-500" />,
      bg: "bg-red-50",
    },
    {
      label: "Positive",
      value: stats.positive,
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />,
      bg: "bg-emerald-50",
    },
    {
      label: "Resolved",
      value: stats.resolved,
      icon: <MessageSquare className="w-4 h-4 text-blue-500" />,
      bg: "bg-blue-50",
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-500 rounded-xl flex items-center justify-center shadow-sm">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">Behavior Log</h1>
              <p className="text-xs text-gray-400">
                Track incidents, notes and positive behaviour
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate("../add-note")}
            className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" /> Add Note
          </button>
        </div>

        {/* Stats strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {STAT_TILES.map((s) => (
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
            <Search className="absolute inset-y-0 inset-s-3 my-auto w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search incidents…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full ps-9 pe-3 py-2 text-sm bg-gray-50 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400/30"
            />
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {FILTER_TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setFilterCat(t.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                  filterCat === t.key
                    ? "bg-amber-500 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Cards grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : list.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
            <Users className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">No records found</p>
            <p className="text-xs text-gray-400 mt-1">
              {search || filterCat !== "all"
                ? "Try adjusting your filters"
                : "Log your first behavior note"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {list.map((r) => (
              <IncidentCard key={r.id} record={r} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
