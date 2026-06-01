import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Clock,
  Loader2,
  Send,
  Sparkles,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useLocation, useNavigate } from "react-router-dom";
import {
  isStudentAssignmentCompleted,
  useStudentAssignments,
  useSubmitStudentAssignment,
  type StudentAssignment,
} from "../../../hooks/student/useStudentAssignments";

// â”€â”€ helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000);
}

function dueBadge(
  days: number | null,
  status: string,
): { label: string; bg: string; text: string } {
  if (status === "submitted" || status === "returned")
    return {
      label: "Submitted",
      bg: "bg-emerald-50",
      text: "text-emerald-700",
    };
  if (status === "graded")
    return { label: "Graded", bg: "bg-emerald-50", text: "text-emerald-700" };
  if (status === "late")
    return { label: "Late", bg: "bg-amber-50", text: "text-amber-700" };
  if (days === null)
    return { label: "No due", bg: "bg-gray-50", text: "text-gray-500" };
  if (days < 0)
    return {
      label: `${Math.abs(days)}d overdue`,
      bg: "bg-red-50",
      text: "text-red-700",
    };
  if (days === 0)
    return { label: "Due today", bg: "bg-amber-50", text: "text-amber-700" };
  if (days <= 3)
    return {
      label: `${days}d left`,
      bg: "bg-orange-50",
      text: "text-orange-700",
    };
  return { label: `${days}d left`, bg: "bg-sky-50", text: "text-sky-600" };
}

const CARD_COLORS = [
  { from: "from-indigo-50", accent: "bg-indigo-500", ring: "ring-indigo-100" },
  { from: "from-violet-50", accent: "bg-violet-500", ring: "ring-violet-100" },
  { from: "from-sky-50", accent: "bg-sky-500", ring: "ring-sky-100" },
  {
    from: "from-emerald-50",
    accent: "bg-emerald-500",
    ring: "ring-emerald-100",
  },
  { from: "from-amber-50", accent: "bg-amber-500", ring: "ring-amber-100" },
  { from: "from-rose-50", accent: "bg-rose-500", ring: "ring-rose-100" },
];

function cardColor(id: string) {
  const n = id.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  return CARD_COLORS[n % CARD_COLORS.length];
}

// â”€â”€ assignment card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function AssignmentCard({ assignment }: { assignment: StudentAssignment }) {
  const color = cardColor(assignment.id);
  const days = daysUntil(assignment.due_date);
  const badge = dueBadge(days, assignment.status);
  const isDone = isStudentAssignmentCompleted(assignment);
  const isOverdue = days !== null && days < 0 && !isDone;

  return (
    <div
      className={`relative bg-linear-to-br ${color.from} to-white border border-gray-100 rounded-2xl overflow-hidden hover:shadow-md transition-all duration-200 hover:-translate-y-0.5`}
    >
      {/* Top accent stripe */}
      <div
        className={`h-1 w-full ${color.accent} ${isDone ? "opacity-40" : ""}`}
      />

      <div className="p-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div
            className={`w-10 h-10 ${color.accent} rounded-xl flex items-center justify-center shrink-0 ${isDone ? "opacity-50" : ""}`}
          >
            <ClipboardList className="w-5 h-5 text-white" />
          </div>
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded-full ${badge.bg} ${badge.text} shrink-0`}
          >
            {badge.label}
          </span>
        </div>

        {/* Title & course */}
        <h3
          className={`text-sm font-bold leading-snug mb-1 ${isDone ? "text-gray-400 line-through" : "text-gray-900"}`}
        >
          {assignment.title}
        </h3>
        <p className="text-xs text-gray-500 mb-3">
          {assignment.course_name ?? "â€”"}
        </p>

        {/* Description */}
        {assignment.description && (
          <p className="text-xs text-gray-500 line-clamp-2 mb-3">
            {assignment.description}
          </p>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-gray-100/80">
          <div className="flex items-center gap-1.5 text-xs text-gray-400">
            <Clock className="w-3.5 h-3.5" />
            {assignment.due_date
              ? new Date(assignment.due_date).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })
              : "No deadline"}
          </div>
          {assignment.max_score != null && (
            <span className="text-xs font-semibold text-gray-600">
              {assignment.max_score} pts
            </span>
          )}
        </div>

        {/* Overdue warning strip */}
        {isOverdue && (
          <div className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-red-600 bg-red-50 rounded-lg px-2.5 py-1.5">
            <AlertCircle className="w-3.5 h-3.5" />
            OVERDUE — Submit immediately
          </div>
        )}
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden animate-pulse">
      <div className="h-1 bg-gray-100 w-full" />
      <div className="p-5 space-y-3">
        <div className="flex items-start justify-between">
          <div className="w-10 h-10 bg-gray-100 rounded-xl" />
          <div className="h-6 w-16 bg-gray-100 rounded-full" />
        </div>
        <div className="h-4 bg-gray-100 rounded w-3/4" />
        <div className="h-3 bg-gray-100 rounded w-1/2" />
      </div>
    </div>
  );
}

// â”€â”€ sub-pages â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

type FilterStatus = "all" | "pending" | "submitted" | "graded" | "overdue";

function MyAssignments() {
  const { data: assignments, isLoading } = useStudentAssignments();
  const [filter, setFilter] = useState<FilterStatus>("all");

  const categorized = useMemo(() => {
    const list = assignments ?? [];
    const overdue = list.filter((a) => {
      const d = daysUntil(a.due_date);
      return d !== null && d < 0 && !isStudentAssignmentCompleted(a);
    });
    const pending = list.filter((a) => {
      const d = daysUntil(a.due_date);
      return !isStudentAssignmentCompleted(a) && (d === null || d >= 0);
    });
    const submitted = list.filter(
      (a) =>
        a.status === "submitted" ||
        a.status === "late" ||
        a.status === "returned",
    );
    const graded = list.filter((a) => a.status === "graded");
    return { overdue, pending, submitted, graded };
  }, [assignments]);

  const filtered = useMemo(() => {
    const list = assignments ?? [];
    if (filter === "all") return list;
    if (filter === "overdue") return categorized.overdue;
    if (filter === "submitted") return categorized.submitted;
    return list.filter((a) => a.status === filter);
  }, [assignments, filter, categorized]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-orange-500 rounded-xl flex items-center justify-center shadow-sm">
            <ClipboardList className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">My Assignments</h1>
            <p className="text-xs text-gray-400 mt-0.5">
              {assignments?.length ?? 0} total
            </p>
          </div>
        </div>

        {/* Stats strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            {
              label: "Pending",
              value: categorized.pending.length,
              icon: <Clock className="w-4 h-4 text-orange-500" />,
              bg: "bg-orange-50",
            },
            {
              label: "Overdue",
              value: categorized.overdue.length,
              icon: <AlertCircle className="w-4 h-4 text-red-500" />,
              bg: "bg-red-50",
            },
            {
              label: "Submitted",
              value: categorized.submitted.length,
              icon: <Send className="w-4 h-4 text-sky-500" />,
              bg: "bg-sky-50",
            },
            {
              label: "Graded",
              value: categorized.graded.length,
              icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />,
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

        {/* Filter chips */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              "all",
              "pending",
              "overdue",
              "submitted",
              "graded",
            ] as FilterStatus[]
          ).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors cursor-pointer ${
                filter === f
                  ? "bg-orange-500 text-white shadow-sm"
                  : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {/* Card grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
            <ClipboardList className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500">No assignments</p>
            <p className="text-xs text-gray-400 mt-1">
              Great — you're all caught up!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((a: StudentAssignment) => (
              <AssignmentCard key={a.id} assignment={a} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

function Submit() {
  const { data: assignments } = useStudentAssignments();
  const submitAssignment = useSubmitStudentAssignment();
  const [assignmentId, setAssignmentId] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | undefined>();

  const pendingList = (assignments ?? []).filter(
    (a) => !isStudentAssignmentCompleted(a),
  );
  const canSubmit =
    assignmentId.length > 0 &&
    (notes.trim().length > 0 || file !== undefined) &&
    !submitAssignment.isPending;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) {
      toast.error("Select an assignment and attach work before submitting.");
      return;
    }

    submitAssignment.mutate(
      { assignmentId, textContent: notes, file },
      {
        onSuccess: () => {
          toast.success("Assignment submitted");
          setAssignmentId("");
          setNotes("");
          setFile(undefined);
        },
        onError: () => {
          toast.error("Failed to submit assignment");
        },
      },
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-2xl mx-auto">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-orange-500 flex items-center justify-center shadow-sm">
              <Send className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Submit Assignment
              </h1>
              <p className="text-sm text-gray-500">
                Upload your completed work
              </p>
            </div>
          </div>

          {pendingList.length > 0 && (
            <div className="mb-4 p-3 bg-amber-50 rounded-xl border border-amber-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
              <p className="text-xs text-amber-700 font-medium">
                {pendingList.length} assignment
                {pendingList.length !== 1 ? "s" : ""} pending submission
              </p>
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                Select Assignment
              </label>
              <select
                value={assignmentId}
                onChange={(event) => setAssignmentId(event.target.value)}
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400 bg-white"
              >
                <option value="">Choose an assignment…</option>
                {pendingList.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title}{" "}
                    {a.due_date
                      ? `â€” Due ${new Date(a.due_date).toLocaleDateString()}`
                      : ""}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                Notes (optional)
              </label>
              <textarea
                rows={4}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Add any notes for your teacher…"
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400 resize-none"
              />
            </div>
            <div className="border-2 border-dashed border-gray-200 rounded-xl p-8 text-center hover:border-orange-300 transition-colors">
              <BookOpen className="w-8 h-8 text-gray-300 mx-auto mb-3" />
              <p className="text-sm font-medium text-gray-500">
                {file ? file.name : "Attach completed work"}
              </p>
              <p className="text-xs text-gray-400 mt-1">
                PDF, DOC, image, spreadsheet, or text, up to 10 MB
              </p>
              <label className="mt-4 inline-flex px-4 py-2 bg-orange-500 text-white text-sm rounded-lg font-medium hover:bg-orange-600 transition-colors cursor-pointer">
                <input
                  type="file"
                  className="sr-only"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.md,image/*"
                  onChange={(event) => setFile(event.target.files?.[0])}
                />
                Browse File
              </label>
            </div>
            <button
              type="submit"
              disabled={!canSubmit}
              className="w-full py-2.5 bg-orange-500 text-white text-sm rounded-xl font-semibold hover:bg-orange-600 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitAssignment.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              {submitAssignment.isPending
                ? "Submitting..."
                : "Submit Assignment"}
            </button>
          </form>
        </div>
      </div>
    </motion.div>
  );
}

// â”€â”€ router â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const componentMap: Record<string, React.ComponentType> = {
  "my-assignments": MyAssignments,
  submit: Submit,
};

export default function StudentAssignments() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/s/assignments/my-assignments", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
