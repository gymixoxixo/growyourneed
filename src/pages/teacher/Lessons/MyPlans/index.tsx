import {
  Archive,
  BookMarked,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  FileText,
  LayoutGrid,
  List,
  Plus,
  Search,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import ConfirmModal from "../../../../components/ConfirmModal";
import type { LessonPlan } from "../../../../hooks/teacher/useTeacherLessons";
import {
  useDeleteTeacherLesson,
  useTeacherLessons,
} from "../../../../hooks/teacher/useTeacherLessons";

// ── helpers ──────────────────────────────────────────────────────────────────

type PlanStatus = "draft" | "published" | "archived";

const STATUS_META: Record<
  PlanStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  published: {
    label: "Published",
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
  archived: {
    label: "Archived",
    bg: "bg-gray-100",
    text: "text-gray-500",
    dot: "bg-gray-400",
  },
};

const CARD_ACCENTS = [
  {
    gradient: "from-indigo-50",
    border: "border-indigo-200",
    iconBg: "bg-indigo-100",
    iconText: "text-indigo-600",
  },
  {
    gradient: "from-violet-50",
    border: "border-violet-200",
    iconBg: "bg-violet-100",
    iconText: "text-violet-600",
  },
  {
    gradient: "from-blue-50",
    border: "border-blue-200",
    iconBg: "bg-blue-100",
    iconText: "text-blue-600",
  },
  {
    gradient: "from-emerald-50",
    border: "border-emerald-200",
    iconBg: "bg-emerald-100",
    iconText: "text-emerald-600",
  },
  {
    gradient: "from-rose-50",
    border: "border-rose-200",
    iconBg: "bg-rose-100",
    iconText: "text-rose-600",
  },
  {
    gradient: "from-amber-50",
    border: "border-amber-200",
    iconBg: "bg-amber-100",
    iconText: "text-amber-600",
  },
  {
    gradient: "from-cyan-50",
    border: "border-cyan-200",
    iconBg: "bg-cyan-100",
    iconText: "text-cyan-600",
  },
  {
    gradient: "from-teal-50",
    border: "border-teal-200",
    iconBg: "bg-teal-100",
    iconText: "text-teal-600",
  },
];

function cardAccent(id: string) {
  const n = id.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  return CARD_ACCENTS[n % CARD_ACCENTS.length];
}

function formatDate(d: string | null) {
  if (!d) return null;
  return new Date(d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// ── card component ────────────────────────────────────────────────────────────

interface PlanCardProps {
  plan: LessonPlan;
  onEdit: () => void;
  onDelete: () => void;
}

function PlanCard({ plan, onEdit, onDelete }: PlanCardProps) {
  const accent = cardAccent(plan.id);
  const sm = STATUS_META[plan.status as PlanStatus] ?? STATUS_META.draft;

  return (
    <div
      className={`group relative bg-linear-to-br ${accent.gradient} to-white border ${accent.border} rounded-2xl p-5 flex flex-col gap-3 hover:shadow-md transition-all duration-200 hover:-translate-y-0.5`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div
          className={`w-10 h-10 ${accent.iconBg} rounded-xl flex items-center justify-center shrink-0`}
        >
          <BookMarked className={`w-5 h-5 ${accent.iconText}`} />
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onEdit}
            className="p-1.5 rounded-lg text-gray-300 hover:text-gray-600 hover:bg-white transition-colors cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onDelete}
            className="p-1.5 rounded-lg text-gray-300 hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Title & subject */}
      <div className="flex-1 cursor-pointer" onClick={onEdit}>
        <h3 className="font-semibold text-gray-900 text-sm leading-snug line-clamp-2">
          {plan.title}
        </h3>
        {plan.subject && (
          <p className="text-xs text-gray-400 mt-1">{plan.subject}</p>
        )}
        {plan.content && (
          <p className="text-xs text-gray-500 mt-2 line-clamp-2 leading-relaxed">
            {plan.content}
          </p>
        )}
      </div>

      {/* Meta chips */}
      <div className="flex flex-wrap gap-1.5">
        {plan.objectives && (
          <span className="flex items-center gap-1 px-2 py-0.5 bg-white rounded-lg border border-gray-100 text-xs text-gray-500">
            <Target className="w-3 h-3 text-blue-400" /> Objectives
          </span>
        )}
        {plan.resources && (
          <span className="flex items-center gap-1 px-2 py-0.5 bg-white rounded-lg border border-gray-100 text-xs text-gray-500">
            <FileText className="w-3 h-3 text-purple-400" /> Resources
          </span>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between pt-2 border-t border-white/80">
        <span
          className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${sm.bg} ${sm.text}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${sm.dot}`} />
          {sm.label}
        </span>
        {plan.lesson_date && (
          <span className="flex items-center gap-1 text-xs text-gray-400">
            <Calendar className="w-3 h-3" />
            {formatDate(plan.lesson_date)}
          </span>
        )}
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
      <div className="h-3 bg-gray-100 rounded" />
      <div className="h-3 bg-gray-100 rounded w-2/3" />
    </div>
  );
}

// ── page ─────────────────────────────────────────────────────────────────────

export default function MyPlans() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<PlanStatus | "all">("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const { data: plans = [], isLoading } = useTeacherLessons();
  const deletePlan = useDeleteTeacherLesson();

  const filtered = useMemo(() => {
    let items = plans as LessonPlan[];
    if (filterStatus !== "all")
      items = items.filter((p) => p.status === filterStatus);
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          (p.subject ?? "").toLowerCase().includes(q),
      );
    }
    return items.sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  }, [plans, filterStatus, search]);

  const stats = useMemo(
    () => ({
      total: plans.length,
      published: plans.filter((p) => p.status === "published").length,
      draft: plans.filter((p) => p.status === "draft").length,
      archived: plans.filter((p) => p.status === "archived").length,
    }),
    [plans],
  );

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deletePlan.mutateAsync(deleteTarget);
      toast.success("Lesson plan deleted");
    } catch {
      toast.error("Failed to delete");
    } finally {
      setDeleteTarget(null);
    }
  };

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
              <BookMarked className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                My Lesson Plans
              </h1>
              <p className="text-xs text-gray-400">
                {isLoading ? "Loading\u2026" : `${stats.total} plans`}
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate("/t/lessons/create-plan")}
            className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" />
            New Plan
          </button>
        </div>

        {/* ── Stats strip ── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            {
              label: "Total",
              value: stats.total,
              icon: <BookMarked className="w-4 h-4 text-indigo-400" />,
              color: "text-indigo-600",
            },
            {
              label: "Published",
              value: stats.published,
              icon: <CheckCircle2 className="w-4 h-4 text-emerald-400" />,
              color: "text-emerald-600",
            },
            {
              label: "Draft",
              value: stats.draft,
              icon: <Clock className="w-4 h-4 text-amber-400" />,
              color: "text-amber-600",
            },
            {
              label: "Archived",
              value: stats.archived,
              icon: <Archive className="w-4 h-4 text-gray-400" />,
              color: "text-gray-500",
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
              placeholder="Search plans…"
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

          {(["all", "published", "draft", "archived"] as const).map((s) => (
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
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-16 text-center">
            <BookMarked className="w-12 h-12 text-gray-200 mx-auto mb-4" />
            <p className="text-gray-500 font-medium">No lesson plans found</p>
            <p className="text-sm text-gray-400 mt-1">
              {search
                ? "Try a different search"
                : "Create your first lesson plan"}
            </p>
            {!search && (
              <button
                onClick={() => navigate("/t/lessons/create-plan")}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Create Plan
              </button>
            )}
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((plan) => (
              <PlanCard
                key={plan.id}
                plan={plan}
                onEdit={() => navigate(`/t/lessons/create-plan?id=${plan.id}`)}
                onDelete={() => setDeleteTarget(plan.id)}
              />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="divide-y divide-gray-50">
              {filtered.map((plan) => {
                const sm =
                  STATUS_META[plan.status as PlanStatus] ?? STATUS_META.draft;
                const accent = cardAccent(plan.id);
                return (
                  <div
                    key={plan.id}
                    className="flex items-center gap-4 px-5 py-3.5 hover:bg-gray-50 transition-colors"
                  >
                    <div
                      className={`w-9 h-9 ${accent.iconBg} rounded-xl flex items-center justify-center shrink-0`}
                    >
                      <BookMarked className={`w-4 h-4 ${accent.iconText}`} />
                    </div>
                    <div
                      className="flex-1 min-w-0 cursor-pointer"
                      onClick={() =>
                        navigate(`/t/lessons/create-plan?id=${plan.id}`)
                      }
                    >
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {plan.title}
                      </p>
                      <p className="text-xs text-gray-400">
                        {plan.subject ?? "—"}
                      </p>
                    </div>
                    <span
                      className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${sm.bg} ${sm.text}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${sm.dot}`} />
                      {sm.label}
                    </span>
                    {plan.lesson_date && (
                      <span className="flex max-md:hidden items-center gap-1 text-xs text-gray-400">
                        <Calendar className="w-3 h-3" />
                        {formatDate(plan.lesson_date)}
                      </span>
                    )}
                    <button
                      onClick={() => setDeleteTarget(plan.id)}
                      className="p-1.5 rounded-lg text-gray-300 hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Lesson Plan"
        message="Are you sure you want to delete this lesson plan? This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
