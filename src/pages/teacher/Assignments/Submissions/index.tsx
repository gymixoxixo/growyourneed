import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  FileText,
  Search,
  Users,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTeacherAssignments } from "../../../../hooks/teacher/useTeacherAssignments";
import type { Assignment } from "../../../../types";

type SubmissionFilter =
  | "all"
  | "needs-review"
  | "graded"
  | "missing"
  | "closed";
type SortKey = "newest" | "oldest" | "due" | "latest-submission";

const FILTERS: Array<{ key: SubmissionFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "needs-review", label: "Needs Review" },
  { key: "graded", label: "Graded" },
  { key: "missing", label: "Missing" },
  { key: "closed", label: "Closed" },
];

const SORT_OPTIONS: Array<{ key: SortKey; label: string }> = [
  { key: "newest", label: "Newest first" },
  { key: "oldest", label: "Oldest first" },
  { key: "due", label: "By due date" },
  { key: "latest-submission", label: "Latest submission" },
];

const CARD_COLORS = [
  {
    from: "from-indigo-50",
    accent: "bg-indigo-500",
    iconBg: "bg-indigo-100",
    iconText: "text-indigo-600",
    border: "border-indigo-200",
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
  const n = id.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return CARD_COLORS[n % CARD_COLORS.length];
}

function count(
  assignment: Assignment,
  key:
    | "enrolled_student_count"
    | "submitted_count"
    | "pending_review_count"
    | "graded_count"
    | "returned_count"
    | "late_count"
    | "missing_submission_count",
): number {
  return assignment[key] ?? 0;
}

function timestamp(value: string | null | undefined): number {
  if (!value) return 0;
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

function dueMeta(due: string | null | undefined): {
  label: string;
  cls: string;
  urgent: boolean;
} {
  if (!due) {
    return { label: "No due date", cls: "text-gray-400", urgent: false };
  }

  const parsed = new Date(due);
  if (Number.isNaN(parsed.getTime())) {
    return { label: "Due date invalid", cls: "text-amber-600", urgent: true };
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(due)) {
    parsed.setHours(23, 59, 59, 999);
  }

  const diff = Math.ceil((parsed.getTime() - Date.now()) / 86_400_000);
  if (diff < 0) {
    return { label: "Past due", cls: "text-red-600 font-bold", urgent: true };
  }
  if (diff === 0) {
    return {
      label: "Due today",
      cls: "text-red-500 font-semibold",
      urgent: true,
    };
  }
  if (diff === 1) {
    return {
      label: "Due tomorrow",
      cls: "text-amber-600 font-semibold",
      urgent: true,
    };
  }
  if (diff <= 7) {
    return { label: `Due in ${diff}d`, cls: "text-amber-500", urgent: false };
  }
  return {
    label: parsed.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    }),
    cls: "text-gray-400",
    urgent: false,
  };
}

function submissionMeta(assignment: Assignment): {
  label: string;
  bg: string;
  text: string;
  dot: string;
} {
  const pending = count(assignment, "pending_review_count");
  const graded = count(assignment, "graded_count");
  const submitted = count(assignment, "submitted_count");
  const missing = count(assignment, "missing_submission_count");

  if (pending > 0) {
    return {
      label: `${pending} to grade`,
      bg: "bg-amber-50",
      text: "text-amber-700",
      dot: "bg-amber-400",
    };
  }
  if (submitted > 0 && graded === submitted) {
    return {
      label: "All graded",
      bg: "bg-emerald-50",
      text: "text-emerald-700",
      dot: "bg-emerald-400",
    };
  }
  if (missing > 0) {
    return {
      label: `${missing} missing`,
      bg: "bg-rose-50",
      text: "text-rose-700",
      dot: "bg-rose-400",
    };
  }
  if (assignment.status === "closed") {
    return {
      label: "Closed",
      bg: "bg-gray-100",
      text: "text-gray-600",
      dot: "bg-gray-400",
    };
  }
  return {
    label: "No submissions",
    bg: "bg-slate-100",
    text: "text-slate-600",
    dot: "bg-slate-400",
  };
}

function shouldShowAssignment(
  assignment: Assignment,
  filterStatus: SubmissionFilter,
) {
  if (assignment.status === "draft") return false;

  switch (filterStatus) {
    case "needs-review":
      return count(assignment, "pending_review_count") > 0;
    case "graded":
      return count(assignment, "graded_count") > 0;
    case "missing":
      return count(assignment, "missing_submission_count") > 0;
    case "closed":
      return assignment.status === "closed";
    default:
      return true;
  }
}

interface CardProps {
  assignment: Assignment;
  onView: () => void;
}

function SubmissionCard({ assignment, onView }: CardProps) {
  const color = cardColor(assignment.id);
  const meta = submissionMeta(assignment);
  const due = dueMeta(assignment.due_date);
  const enrolled = count(assignment, "enrolled_student_count");
  const submitted = count(assignment, "submitted_count");
  const pending = count(assignment, "pending_review_count");
  const graded = count(assignment, "graded_count");
  const missing = count(assignment, "missing_submission_count");
  const reviewedPct =
    submitted > 0 ? Math.round((graded / submitted) * 100) : 0;
  const latestSubmittedAt = assignment.latest_submission_at
    ? new Date(assignment.latest_submission_at).toLocaleString()
    : null;

  return (
    <div
      className={`relative bg-linear-to-br ${color.from} to-white border ${color.border} rounded-2xl p-5 flex flex-col gap-3 hover:shadow-md transition-all duration-200 hover:-translate-y-0.5`}
    >
      <div
        className={`absolute top-0 inset-x-0 h-1 rounded-t-2xl ${color.accent}`}
      />

      <div className="flex items-start justify-between gap-2 pt-1">
        <div
          className={`w-10 h-10 ${color.iconBg} rounded-xl flex items-center justify-center shrink-0`}
        >
          <FileText className={`w-5 h-5 ${color.iconText}`} />
        </div>
        <span
          className={`text-xs font-semibold px-2.5 py-1 rounded-full ${meta.bg} ${meta.text} flex items-center gap-1`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
          {meta.label}
        </span>
      </div>

      <div>
        <h3 className="font-bold text-gray-900 text-sm leading-snug line-clamp-2">
          {assignment.title}
        </h3>
        <p className="text-xs text-gray-400 mt-0.5">
          {assignment.course_name ?? "Course not recorded"}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="bg-white/80 rounded-xl p-2.5">
          <p className="text-xs text-gray-400">Submitted</p>
          <p className="text-base font-bold text-gray-800">
            {submitted}
            {enrolled > 0 ? (
              <span className="text-xs font-semibold text-gray-400">
                /{enrolled}
              </span>
            ) : null}
          </p>
        </div>
        <div className="bg-white/80 rounded-xl p-2.5">
          <p className="text-xs text-gray-400">To grade</p>
          <p
            className={`text-base font-bold ${
              pending > 0 ? "text-amber-600" : "text-gray-800"
            }`}
          >
            {pending}
          </p>
        </div>
        <div className="bg-white/80 rounded-xl p-2.5">
          <p className="text-xs text-gray-400">Graded</p>
          <p className="text-base font-bold text-emerald-600">{graded}</p>
        </div>
        <div className="bg-white/80 rounded-xl p-2.5">
          <p className="text-xs text-gray-400">Missing</p>
          <p
            className={`text-base font-bold ${
              missing > 0 ? "text-rose-600" : "text-gray-800"
            }`}
          >
            {missing}
          </p>
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px] font-semibold text-gray-400">
          <span>Reviewed</span>
          <span>{reviewedPct}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-white/80">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all"
            style={{ width: `${reviewedPct}%` }}
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 pt-1 border-t border-gray-100/80">
        <div className="flex min-w-0 items-center gap-1 text-xs text-gray-400">
          {pending > 0 || due.urgent ? (
            <XCircle className="w-3.5 h-3.5 shrink-0 text-red-400" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-green-400" />
          )}
          <span className={`truncate ${latestSubmittedAt ? "" : due.cls}`}>
            {latestSubmittedAt
              ? `Latest ${latestSubmittedAt}`
              : due.label}
          </span>
        </div>
        <button
          onClick={onView}
          className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 ${color.iconBg} ${color.iconText} rounded-xl hover:opacity-80 transition-opacity cursor-pointer`}
        >
          <Eye className="w-3.5 h-3.5" /> Grade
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
        <div className="h-5 bg-gray-100 rounded-full w-20" />
      </div>
      <div className="space-y-1.5">
        <div className="h-4 bg-gray-100 rounded w-3/4" />
        <div className="h-3 bg-gray-100 rounded w-1/2" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="h-14 bg-gray-50 rounded-xl" />
        <div className="h-14 bg-gray-50 rounded-xl" />
        <div className="h-14 bg-gray-50 rounded-xl" />
        <div className="h-14 bg-gray-50 rounded-xl" />
      </div>
    </div>
  );
}

export default function Submissions() {
  const navigate = useNavigate();
  const { data: assignments, isLoading } = useTeacherAssignments();
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] =
    useState<SubmissionFilter>("all");
  const [sort, setSort] = useState<SortKey>("newest");

  const list = useMemo(() => {
    let items = assignments ?? [];
    items = items.filter((assignment) =>
      shouldShowAssignment(assignment, filterStatus),
    );

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      items = items.filter(
        (assignment) =>
          assignment.title.toLowerCase().includes(q) ||
          (assignment.course_name ?? "").toLowerCase().includes(q),
      );
    }

    return [...items].sort((a, b) => {
      if (sort === "due") {
        const left = a.due_date ? timestamp(a.due_date) : Number.MAX_SAFE_INTEGER;
        const right = b.due_date ? timestamp(b.due_date) : Number.MAX_SAFE_INTEGER;
        return left - right;
      }
      if (sort === "latest-submission") {
        return timestamp(b.latest_submission_at) - timestamp(a.latest_submission_at);
      }
      if (sort === "oldest") {
        return timestamp(a.created_at) - timestamp(b.created_at);
      }
      return timestamp(b.created_at) - timestamp(a.created_at);
    });
  }, [assignments, filterStatus, search, sort]);

  const stats = useMemo(() => {
    const published = (assignments ?? []).filter(
      (assignment) => assignment.status !== "draft",
    );
    return {
      submitted: published.reduce(
        (sum, assignment) => sum + count(assignment, "submitted_count"),
        0,
      ),
      needsReview: published.reduce(
        (sum, assignment) => sum + count(assignment, "pending_review_count"),
        0,
      ),
      graded: published.reduce(
        (sum, assignment) => sum + count(assignment, "graded_count"),
        0,
      ),
      missing: published.reduce(
        (sum, assignment) => sum + count(assignment, "missing_submission_count"),
        0,
      ),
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
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center shadow-sm">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">Submissions</h1>
              <p className="text-xs text-gray-400">
                Review latest student work by assignment
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            {
              label: "Submitted",
              value: stats.submitted,
              icon: <FileText className="w-4 h-4 text-indigo-500" />,
              bg: "bg-indigo-50",
            },
            {
              label: "Needs Review",
              value: stats.needsReview,
              icon: <Clock className="w-4 h-4 text-amber-500" />,
              bg: "bg-amber-50",
            },
            {
              label: "Graded",
              value: stats.graded,
              icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />,
              bg: "bg-emerald-50",
            },
            {
              label: "Missing",
              value: stats.missing,
              icon: <AlertTriangle className="w-4 h-4 text-red-500" />,
              bg: "bg-red-50",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-3"
            >
              <div
                className={`w-9 h-9 ${stat.bg} rounded-xl flex items-center justify-center shrink-0`}
              >
                {stat.icon}
              </div>
              <div>
                <p className="text-xl font-bold text-gray-900">
                  {isLoading ? "-" : stat.value}
                </p>
                <p className="text-xs text-gray-400">{stat.label}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-3 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-45">
            <Search className="absolute inset-y-0 inset-s-3 my-auto w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search assignments..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full ps-9 pe-3 py-2 text-sm bg-gray-50 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-400/30"
            />
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {FILTERS.map((filter) => (
              <button
                key={filter.key}
                onClick={() => setFilterStatus(filter.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                  filterStatus === filter.key
                    ? "bg-indigo-600 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
          <div className="relative">
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
              className="appearance-none pe-7 ps-3 py-1.5 text-xs bg-gray-100 border border-transparent rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-400/30 cursor-pointer"
              aria-label="Sort submissions"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute inset-e-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <SkeletonCard key={index} />
            ))}
          </div>
        ) : list.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
            <Users className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">
              No submission queues found
            </p>
            <p className="text-xs text-gray-400 mt-1">
              {search || filterStatus !== "all"
                ? "Try adjusting your filters"
                : "Published assignments will appear here when students can submit work"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {list.map((assignment) => (
              <SubmissionCard
                key={assignment.id}
                assignment={assignment}
                onView={() =>
                  navigate(`/t/assignments/speed-grader?id=${assignment.id}`)
                }
              />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
