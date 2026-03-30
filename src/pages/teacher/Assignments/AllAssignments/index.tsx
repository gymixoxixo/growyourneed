import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  FileEdit,
  FileText,
  Hash,
  LayoutGrid,
  List,
  Plus,
  Search,
  Star,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  useTeacherAssignments,
  type AssignmentFilters,
} from "../../../../hooks/teacher/useTeacherAssignments";
import type { Assignment, AssignmentStatus } from "../../../../types";

// ── helpers ──────────────────────────────────────────────────────────────────

const STATUS_META: Record<
  AssignmentStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  active: {
    label: "Active",
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    dot: "bg-emerald-400",
  },
  draft: {
    label: "Draft",
    bg: "bg-amber-50",
    text: "text-amber-700",
    dot: "bg-amber-400",
  },
  closed: {
    label: "Closed",
    bg: "bg-gray-100",
    text: "text-gray-500",
    dot: "bg-gray-400",
  },
};

const CARD_COLORS = [
  {
    from: "from-indigo-50",
    border: "border-indigo-200",
    accent: "text-indigo-600",
    icon: "bg-indigo-100",
  },
  {
    from: "from-violet-50",
    border: "border-violet-200",
    accent: "text-violet-600",
    icon: "bg-violet-100",
  },
  {
    from: "from-blue-50",
    border: "border-blue-200",
    accent: "text-blue-600",
    icon: "bg-blue-100",
  },
  {
    from: "from-emerald-50",
    border: "border-emerald-200",
    accent: "text-emerald-600",
    icon: "bg-emerald-100",
  },
  {
    from: "from-rose-50",
    border: "border-rose-200",
    accent: "text-rose-600",
    icon: "bg-rose-100",
  },
  {
    from: "from-amber-50",
    border: "border-amber-200",
    accent: "text-amber-600",
    icon: "bg-amber-100",
  },
  {
    from: "from-cyan-50",
    border: "border-cyan-200",
    accent: "text-cyan-600",
    icon: "bg-cyan-100",
  },
  {
    from: "from-teal-50",
    border: "border-teal-200",
    accent: "text-teal-600",
    icon: "bg-teal-100",
  },
];

function cardColor(id: string) {
  const n = id.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  return CARD_COLORS[n % CARD_COLORS.length];
}

function formatDue(date: string | null): {
  label: string;
  urgent: boolean;
  overdue: boolean;
} {
  if (!date) return { label: "No due date", urgent: false, overdue: false };
  const d = new Date(date);
  const now = new Date();
  const diffMs = d.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / 86400000);
  if (diffDays < 0)
    return {
      label: `${Math.abs(diffDays)}d overdue`,
      urgent: false,
      overdue: true,
    };
  if (diffDays === 0)
    return { label: "Due today", urgent: true, overdue: false };
  if (diffDays <= 3)
    return { label: `Due in ${diffDays}d`, urgent: true, overdue: false };
  return {
    label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    urgent: false,
    overdue: false,
  };
}

const SORT_OPTIONS = [
  { label: "Newest", value: "newest" },
  { label: "Due Date", value: "due" },
  { label: "Title A–Z", value: "title" },
  { label: "Score", value: "score" },
] as const;
type SortKey = (typeof SORT_OPTIONS)[number]["value"];

// ── component ─────────────────────────────────────────────────────────────────

interface AssignmentCardProps {
  assignment: Assignment;
  onClick: () => void;
}

function AssignmentCard({ assignment: a, onClick }: AssignmentCardProps) {
  const color = cardColor(a.id);
  const statusMeta = STATUS_META[a.status] ?? STATUS_META.draft;
  const due = formatDue(a.due_date);

  return (
    <div
      onClick={onClick}
      className={`group relative bg-linear-to-br ${color.from} to-white border ${color.border} rounded-2xl p-5 cursor-pointer hover:shadow-md transition-all duration-200 flex flex-col gap-3 hover:-translate-y-0.5`}
    >
      {/* Top row */}
      <div className="flex items-start justify-between gap-2">
        <div
          className={`w-10 h-10 ${color.icon} rounded-xl flex items-center justify-center shrink-0`}
        >
          <ClipboardList className={`w-5 h-5 ${color.accent}`} />
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${statusMeta.bg} ${statusMeta.text}`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full inline-block ${statusMeta.dot}`}
            />
            {statusMeta.label}
          </span>
        </div>
      </div>

      {/* Title & subject */}
      <div className="flex-1">
        <h3 className="font-semibold text-gray-900 text-sm leading-snug line-clamp-2">
          {a.title}
        </h3>
        {a.course_name && (
          <p className="text-xs text-gray-400 mt-1">{a.course_name}</p>
        )}
      </div>

      {/* Footer row */}
      <div className="flex items-center justify-between pt-2 border-t border-white/80">
        <div className="flex items-center gap-3 text-xs text-gray-500">
          <span
            className={`flex items-center gap-1 ${due.overdue ? "text-red-500 font-semibold" : due.urgent ? "text-amber-600 font-semibold" : ""}`}
          >
            {due.overdue ? (
              <AlertTriangle className="w-3 h-3" />
            ) : (
              <Clock className="w-3 h-3" />
            )}
            {due.label}
          </span>
          {a.max_score != null && (
            <span className="flex items-center gap-1">
              <Star className="w-3 h-3 text-amber-400" />
              {a.max_score} pts
            </span>
          )}
        </div>
        <ChevronRight
          className={`w-4 h-4 text-gray-300 group-hover:${color.accent.replace("text-", "text-")} transition-colors`}
        />
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-5 flex flex-col gap-3 animate-pulse">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 bg-gray-100 rounded-xl" />
        <div className="flex-1 space-y-2">
          <div className="h-4 bg-gray-100 rounded w-3/4" />
          <div className="h-3 bg-gray-100 rounded w-1/2" />
        </div>
      </div>
      <div className="h-3 bg-gray-100 rounded w-full" />
      <div className="h-3 bg-gray-100 rounded w-2/3" />
    </div>
  );
}

export default function AllAssignments() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<AssignmentStatus | "all">(
    "all",
  );
  const [sortKey, setSortKey] = useState<SortKey>("newest");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const queryFilters: AssignmentFilters =
    filterStatus !== "all" ? { status: filterStatus } : {};
  const { data: assignments, isLoading } = useTeacherAssignments(queryFilters);

  const list = useMemo(() => {
    let items = (assignments ?? []) as Assignment[];
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          (a.course_name ?? "").toLowerCase().includes(q),
      );
    }
    switch (sortKey) {
      case "due":
        return [...items].sort((a, b) => {
          if (!a.due_date) return 1;
          if (!b.due_date) return -1;
          return (
            new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
          );
        });
      case "title":
        return [...items].sort((a, b) => a.title.localeCompare(b.title));
      case "score":
        return [...items].sort(
          (a, b) => (b.max_score ?? 0) - (a.max_score ?? 0),
        );
      default:
        return [...items].sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        );
    }
  }, [assignments, search, sortKey]);

  // Stats
  const stats = useMemo(() => {
    const all = (assignments ?? []) as Assignment[];
    return {
      total: all.length,
      active: all.filter((a) => a.status === "active").length,
      draft: all.filter((a) => a.status === "draft").length,
      overdue: all.filter((a) => {
        if (!a.due_date || a.status === "closed") return false;
        return new Date(a.due_date) < new Date();
      }).length,
    };
  }, [assignments]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-6xl mx-auto space-y-5">
        {/* ── Header ── */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">Assignments</h1>
              <p className="text-xs text-gray-400">
                {isLoading ? "Loading\u2026" : `${stats.total} total`}
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate("/t/assignments/create-new")}
            className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" />
            New Assignment
          </button>
        </div>

        {/* ── Stats strip ── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            {
              label: "Total",
              value: stats.total,
              icon: <Hash className="w-4 h-4 text-indigo-400" />,
              color: "text-indigo-600",
            },
            {
              label: "Active",
              value: stats.active,
              icon: <CheckCircle2 className="w-4 h-4 text-emerald-400" />,
              color: "text-emerald-600",
            },
            {
              label: "Drafts",
              value: stats.draft,
              icon: <FileEdit className="w-4 h-4 text-amber-400" />,
              color: "text-amber-600",
            },
            {
              label: "Overdue",
              value: stats.overdue,
              icon: <AlertTriangle className="w-4 h-4 text-rose-400" />,
              color: "text-rose-600",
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

        {/* ── Toolbar ── */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search assignments…"
              className="w-full ps-9 pe-9 py-2.5 border border-gray-200 bg-white rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 placeholder-gray-400"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute inset-e-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Status filter chips */}
          <div className="flex items-center gap-1">
            {(["all", "active", "draft", "closed"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className={`px-3 py-2 rounded-xl text-xs font-medium capitalize transition-all cursor-pointer ${
                  filterStatus === s
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-white border border-gray-200 text-gray-500 hover:bg-gray-50"
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          {/* Sort */}
          <select
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as SortKey)}
            className="px-3 py-2.5 border border-gray-200 bg-white rounded-xl text-xs text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-400 cursor-pointer"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          {/* View toggle */}
          <div className="flex items-center bg-white border border-gray-200 rounded-xl overflow-hidden">
            <button
              onClick={() => setViewMode("grid")}
              className={`p-2.5 transition-colors cursor-pointer ${viewMode === "grid" ? "bg-indigo-600 text-white" : "text-gray-400 hover:text-gray-600"}`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`p-2.5 transition-colors cursor-pointer ${viewMode === "list" ? "bg-indigo-600 text-white" : "text-gray-400 hover:text-gray-600"}`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ── Content ── */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : list.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-16 text-center">
            <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <ClipboardList className="w-8 h-8 text-indigo-300" />
            </div>
            <p className="text-gray-500 font-medium">No assignments found</p>
            <p className="text-sm text-gray-400 mt-1">
              {search
                ? "Try a different search term"
                : "Create your first assignment"}
            </p>
            {!search && (
              <button
                onClick={() => navigate("/t/assignments/create-new")}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Create Assignment
              </button>
            )}
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {list.map((a) => (
              <AssignmentCard
                key={a.id}
                assignment={a}
                onClick={() => navigate("/t/assignments/create-new?id=" + a.id)}
              />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  {["Assignment", "Status", "Due Date", "Max Score", ""].map(
                    (h) => (
                      <th
                        key={h}
                        className="text-start px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider"
                      >
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {list.map((a) => {
                  const sm = STATUS_META[a.status] ?? STATUS_META.draft;
                  const due = formatDue(a.due_date);
                  return (
                    <tr
                      key={a.id}
                      onClick={() =>
                        navigate("/t/assignments/create-new?id=" + a.id)
                      }
                      className="hover:bg-gray-50 transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900">{a.title}</p>
                        {a.course_name && (
                          <p className="text-xs text-gray-400">
                            {a.course_name}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`flex items-center gap-1 w-fit px-2 py-0.5 rounded-full text-xs font-medium ${sm.bg} ${sm.text}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${sm.dot}`}
                          />
                          {sm.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-xs ${due.overdue ? "text-red-500 font-semibold" : due.urgent ? "text-amber-600 font-semibold" : "text-gray-500"}`}
                        >
                          {due.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-500 text-xs">
                        {a.max_score != null ? `${a.max_score} pts` : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <ChevronRight className="w-4 h-4 text-gray-300" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </motion.div>
  );
}
