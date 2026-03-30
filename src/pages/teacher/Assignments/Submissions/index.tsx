import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  FileText,
  Search,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTeacherAssignments } from "../../../../hooks/teacher/useTeacherAssignments";
import type { Assignment } from "../../../../types";

// â”€â”€ types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

type FilterStatus = "all" | "active" | "closed" | "draft";

const STATUS_META: Record<
  string,
  { label: string; bg: string; text: string; dot: string; border: string }
> = {
  active: {
    label: "Active",
    bg: "bg-indigo-50",
    text: "text-indigo-700",
    dot: "bg-indigo-400",
    border: "border-indigo-200",
  },
  closed: {
    label: "Closed",
    bg: "bg-green-50",
    text: "text-green-700",
    dot: "bg-green-400",
    border: "border-green-200",
  },
  draft: {
    label: "Draft",
    bg: "bg-gray-100",
    text: "text-gray-600",
    dot: "bg-gray-400",
    border: "border-gray-200",
  },
  overdue: {
    label: "Overdue",
    bg: "bg-red-50",
    text: "text-red-700",
    dot: "bg-red-400",
    border: "border-red-200",
  },
};

const CARD_COLORS = [
  {
    from: "from-indigo-50",
    accent: "bg-indigo-500",
    iconBg: "bg-indigo-100",
    iconText: "text-indigo-600",
    border: "border-indigo-200",
  },
  {
    from: "from-violet-50",
    accent: "bg-violet-500",
    iconBg: "bg-violet-100",
    iconText: "text-violet-600",
    border: "border-violet-200",
  },
  {
    from: "from-sky-50",
    accent: "bg-sky-500",
    iconBg: "bg-sky-100",
    iconText: "text-sky-600",
    border: "border-sky-200",
  },
  {
    from: "from-emerald-50",
    accent: "bg-emerald-500",
    iconBg: "bg-emerald-100",
    iconText: "text-emerald-600",
    border: "border-emerald-200",
  },
  {
    from: "from-rose-50",
    accent: "bg-rose-500",
    iconBg: "bg-rose-100",
    iconText: "text-rose-600",
    border: "border-rose-200",
  },
  {
    from: "from-amber-50",
    accent: "bg-amber-500",
    iconBg: "bg-amber-100",
    iconText: "text-amber-600",
    border: "border-amber-200",
  },
];

function cardColor(id: string) {
  const n = id.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  return CARD_COLORS[n % CARD_COLORS.length];
}

function dueMeta(due: string | null | undefined): {
  label: string;
  cls: string;
  urgent: boolean;
} {
  if (!due)
    return { label: "No due date", cls: "text-gray-400", urgent: false };
  const diff = Math.floor((new Date(due).getTime() - Date.now()) / 86400000);
  if (diff < 0)
    return { label: "Overdue", cls: "text-red-600 font-bold", urgent: true };
  if (diff === 0)
    return {
      label: "Due today",
      cls: "text-red-500 font-semibold",
      urgent: true,
    };
  if (diff === 1)
    return {
      label: "Due tomorrow",
      cls: "text-amber-600 font-semibold",
      urgent: true,
    };
  if (diff <= 7)
    return { label: `Due in ${diff}d`, cls: "text-amber-500", urgent: false };
  return {
    label: new Date(due).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    }),
    cls: "text-gray-400",
    urgent: false,
  };
}

// â”€â”€ submission card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface CardProps {
  assignment: Assignment;
  onView: () => void;
}

function SubmissionCard({ assignment: a, onView }: CardProps) {
  const color = cardColor(a.id);
  const sm = STATUS_META[a.status] ?? STATUS_META.draft;
  const due = dueMeta(a.due_date);

  return (
    <div
      className={`relative bg-linear-to-br ${color.from} to-white border ${color.border} rounded-2xl p-5 flex flex-col gap-3 hover:shadow-md transition-all duration-200 hover:-translate-y-0.5`}
    >
      {/* Top accent stripe */}
      <div
        className={`absolute top-0 inset-x-0 h-1 rounded-t-2xl ${color.accent}`}
      />

      {/* Header */}
      <div className="flex items-start justify-between gap-2 pt-1">
        <div
          className={`w-10 h-10 ${color.iconBg} rounded-xl flex items-center justify-center shrink-0`}
        >
          <FileText className={`w-5 h-5 ${color.iconText}`} />
        </div>
        <span
          className={`text-xs font-semibold px-2.5 py-1 rounded-full ${sm.bg} ${sm.text} flex items-center gap-1`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${sm.dot}`} />
          {sm.label}
        </span>
      </div>

      {/* Title */}
      <div>
        <h3 className="font-bold text-gray-900 text-sm leading-snug line-clamp-2">
          {a.title}
        </h3>
        <p className="text-xs text-gray-400 mt-0.5">
          {(a as Assignment & { class_name?: string }).class_name ?? "No class"}
        </p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-white/80 rounded-xl p-2.5">
          <p className="text-xs text-gray-400">Max Score</p>
          <p className="text-base font-bold text-gray-800">
            {(a as Assignment & { max_score?: number }).max_score ?? "â€”"}
          </p>
        </div>
        <div className="bg-white/80 rounded-xl p-2.5">
          <p className="text-xs text-gray-400">Due</p>
          <p className={`text-xs font-semibold truncate ${due.cls}`}>
            {due.label}
          </p>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between pt-1 border-t border-gray-100/80">
        <div className="flex items-center gap-1 text-xs text-gray-400">
          {due.urgent ? (
            <XCircle className="w-3.5 h-3.5 text-red-400" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />
          )}
          {due.urgent ? "Needs attention" : "On track"}
        </div>
        <button
          onClick={onView}
          className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 ${color.iconBg} ${color.iconText} rounded-xl hover:opacity-80 transition-opacity cursor-pointer`}
        >
          <Eye className="w-3.5 h-3.5" /> View
        </button>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-5 flex flex-col gap-3 animate-pulse">
      <div className="h-1 rounded-t-2xl bg-gray-100 -mx-5 -mt-5 mb-1" />
      <div className="flex items-start justify-between">
        <div className="w-10 h-10 bg-gray-100 rounded-xl" />
        <div className="h-5 bg-gray-100 rounded-full w-16" />
      </div>
      <div className="space-y-1.5">
        <div className="h-4 bg-gray-100 rounded w-3/4" />
        <div className="h-3 bg-gray-100 rounded w-1/2" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="h-14 bg-gray-50 rounded-xl" />
        <div className="h-14 bg-gray-50 rounded-xl" />
      </div>
    </div>
  );
}

// â”€â”€ page â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const FILTERS: Array<{ key: FilterStatus; label: string }> = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "closed", label: "Graded" },
  { key: "draft", label: "Drafts" },
];

const SORT_OPTIONS = [
  { val: "newest", label: "Newest first" },
  { val: "oldest", label: "Oldest first" },
  { val: "due", label: "By due date" },
];

export default function Submissions() {
  const navigate = useNavigate();
  const { data: assignments, isLoading } = useTeacherAssignments();
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("all");
  const [sort, setSort] = useState("newest");

  const list = useMemo(() => {
    let items = (assignments as Assignment[] | undefined) ?? [];
    if (filterStatus !== "all")
      items = items.filter((a) => a.status === filterStatus);
    if (search) {
      const q = search.toLowerCase();
      items = items.filter((a) => a.title.toLowerCase().includes(q));
    }
    return [...items].sort((a, b) => {
      if (sort === "due")
        return (
          new Date(a.due_date ?? "").getTime() -
          new Date(b.due_date ?? "").getTime()
        );
      if (sort === "oldest")
        return (
          new Date(a.created_at ?? "").getTime() -
          new Date(b.created_at ?? "").getTime()
        );
      return (
        new Date(b.created_at ?? "").getTime() -
        new Date(a.created_at ?? "").getTime()
      );
    });
  }, [assignments, filterStatus, search, sort]);

  const stats = useMemo(() => {
    const all = (assignments as Assignment[] | undefined) ?? [];
    const now = Date.now();
    return {
      total: all.length,
      active: all.filter((a) => a.status === "active").length,
      graded: all.filter((a) => a.status === "closed").length,
      overdue: all.filter(
        (a) =>
          a.due_date &&
          new Date(a.due_date).getTime() < now &&
          a.status !== "closed",
      ).length,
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
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center shadow-sm">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">Submissions</h1>
              <p className="text-xs text-gray-400">
                Review and grade assignment submissions
              </p>
            </div>
          </div>
        </div>

        {/* Stats strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            {
              label: "Total",
              value: stats.total,
              icon: <FileText className="w-4 h-4 text-indigo-500" />,
              bg: "bg-indigo-50",
            },
            {
              label: "Active",
              value: stats.active,
              icon: <Clock className="w-4 h-4 text-sky-500" />,
              bg: "bg-sky-50",
            },
            {
              label: "Graded",
              value: stats.graded,
              icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />,
              bg: "bg-emerald-50",
            },
            {
              label: "Overdue",
              value: stats.overdue,
              icon: <XCircle className="w-4 h-4 text-red-500" />,
              bg: "bg-red-50",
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
            <Search className="absolute inset-y-0 inset-s-3 my-auto w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search assignments…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full ps-9 pe-3 py-2 text-sm bg-gray-50 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-400/30"
            />
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => setFilterStatus(f.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${filterStatus === f.key ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="relative">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="appearance-none pe-7 ps-3 py-1.5 text-xs bg-gray-100 border border-transparent rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-400/30 cursor-pointer"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.val} value={o.val}>
                  {o.label}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute inset-e-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
          </div>
        </div>

        {/* Cards */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : list.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
            <FileText className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">No assignments found</p>
            <p className="text-xs text-gray-400 mt-1">
              {search || filterStatus !== "all"
                ? "Try adjusting your filters"
                : "Create your first assignment"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {list.map((a) => (
              <SubmissionCard
                key={a.id}
                assignment={a}
                onView={() =>
                  navigate(`/t/assignments/speed-grader?id=${a.id}`)
                }
              />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
