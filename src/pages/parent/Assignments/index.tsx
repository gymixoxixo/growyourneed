import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Filter,
} from "lucide-react";
import { motion } from "motion/react";
import { ComponentType, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import {
  getParentAssignmentTaskStatus,
  isParentAssignmentCompleted,
  useParentAssignments,
} from "../../../hooks/parent/useParentAssignments";
import ParentDataErrorState from "../components/ParentDataErrorState";

function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.ceil(diff / 86_400_000);
}

interface DueStyle {
  label: string;
  bg: string;
  text: string;
  border: string;
}

function dueStyle(days: number | null, status: string): DueStyle {
  if (status === "submitted" || status === "graded" || status === "returned")
    return {
      label: status === "submitted" ? "submitted" : status,
      bg: "bg-emerald-50",
      text: "text-emerald-700",
      border: "border-emerald-100",
    };
  if (status === "late")
    return {
      label: "submitted late",
      bg: "bg-amber-50",
      text: "text-amber-700",
      border: "border-amber-200",
    };
  if (days == null)
    return {
      label: "No due date",
      bg: "bg-gray-50",
      text: "text-gray-500",
      border: "border-gray-100",
    };
  if (days < 0)
    return {
      label: `${Math.abs(days)}d overdue`,
      bg: "bg-red-50",
      text: "text-red-600",
      border: "border-red-200",
    };
  if (days === 0)
    return {
      label: "Due today",
      bg: "bg-orange-50",
      text: "text-orange-600",
      border: "border-orange-200",
    };
  if (days <= 2)
    return {
      label: `Due in ${days}d`,
      bg: "bg-amber-50",
      text: "text-amber-700",
      border: "border-amber-200",
    };
  return {
    label: `Due in ${days}d`,
    bg: "bg-sky-50",
    text: "text-sky-700",
    border: "border-sky-100",
  };
}

function AssignmentCard({
  title,
  courseName,
  studentName,
  dueDate,
  status,
  maxScore,
}: {
  title: string;
  courseName: string | null;
  studentName: string | null;
  dueDate: string | null;
  status: string;
  maxScore: number | null;
}) {
  const days = daysUntil(dueDate);
  const sty = dueStyle(days, status);
  const isOverdue = days !== null && days < 0 && status === "pending";

  return (
    <div
      className={`bg-white border-2 ${sty.border} rounded-2xl overflow-hidden hover:shadow-md transition-all hover:-translate-y-0.5`}
    >
      {/* Top accent stripe */}
      <div
        className={`h-1 w-full ${isOverdue ? "bg-red-400" : "bg-sky-400"}`}
      />
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <h3 className="text-sm font-bold text-gray-900 leading-snug line-clamp-2">
            {title}
          </h3>
          <span
            className={`text-[10px] font-black px-2.5 py-1 rounded-full shrink-0 ${sty.bg} ${sty.text}`}
          >
            {sty.label}
          </span>
        </div>

        <div className="space-y-1.5">
          {courseName && (
            <div className="flex items-center gap-1.5 text-xs text-gray-400">
              <ClipboardList className="w-3 h-3" />
              <span>{courseName}</span>
            </div>
          )}
          {studentName && (
            <div className="flex items-center gap-1.5 text-xs text-gray-400">
              <CheckCircle2 className="w-3 h-3" />
              <span>{studentName}</span>
            </div>
          )}
          {dueDate && (
            <div className="flex items-center gap-1.5 text-xs text-gray-400">
              <Calendar className="w-3 h-3" />
              <span>
                {new Date(dueDate).toLocaleDateString("en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })}
              </span>
            </div>
          )}
          {maxScore != null && (
            <div className="flex items-center gap-1.5 text-xs text-gray-400">
              <Filter className="w-3 h-3" />
              <span>Max score: {maxScore}</span>
            </div>
          )}
        </div>

        {isOverdue && (
          <div className="mt-3 flex items-center gap-1.5 bg-red-50 rounded-xl px-3 py-2 text-red-600">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span className="text-xs font-semibold">
              Overdue - please check in with teacher
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function AllAssignments() {
  const { t } = useTranslation();
  const {
    data: assignments = [],
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useParentAssignments();
  const [search, setSearch] = useState("");

  const filtered = useMemo(
    () =>
      assignments.filter(
        (a) =>
          a.title.toLowerCase().includes(search.toLowerCase()) ||
          (a.course_name ?? "").toLowerCase().includes(search.toLowerCase()),
      ),
    [assignments, search],
  );

  type Summary = { submitted: number; pending: number; overdue: number };

  const summary = useMemo<Summary>(() => {
    return assignments.reduce<Summary>(
      (acc, a) => {
        if (isParentAssignmentCompleted(a)) acc.submitted++;
        else if (a.due_date && new Date(a.due_date) < new Date()) acc.overdue++;
        else acc.pending++;
        return acc;
      },
      { submitted: 0, pending: 0, overdue: 0 },
    );
  }, [assignments]);

  if (isLoading) {
    return (
      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="h-44 bg-gray-100 rounded-2xl animate-pulse" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <ParentDataErrorState
        title={t("parent.assignments.errorTitle", "Assignments unavailable")}
        description={t(
          "parent.assignments.errorDescription",
          "Your children's assignment list could not be loaded right now.",
        )}
        retryLabel={t("common.retry", "Retry")}
        isFetching={isFetching}
        onRetry={() => void refetch()}
        tone="sky"
      />
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="bg-linear-to-br from-sky-600 to-indigo-800 rounded-2xl p-5 text-white relative overflow-hidden">
          <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-10 pointer-events-none">
            <ClipboardList className="w-36 h-36 absolute -inset-e-4 -top-4" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <ClipboardList className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">All Assignments</h1>
              <p className="text-sky-200 text-xs">
                {assignments.length} total assignments
              </p>
            </div>
          </div>
        </div>

        {/* Summary stat strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            {
              label: "Submitted",
              value: summary.submitted,
              bg: "bg-linear-to-br from-emerald-50 to-white",
              iconBg: "bg-emerald-500",
              text: "text-emerald-700",
              icon: <CheckCircle2 className="w-4 h-4" />,
            },
            {
              label: "Pending",
              value: summary.pending,
              bg: "bg-linear-to-br from-amber-50 to-white",
              iconBg: "bg-amber-500",
              text: "text-amber-700",
              icon: <Clock className="w-4 h-4" />,
            },
            {
              label: "Overdue",
              value: summary.overdue,
              bg: "bg-linear-to-br from-red-50 to-white",
              iconBg: "bg-red-500",
              text: "text-red-600",
              icon: <AlertTriangle className="w-4 h-4" />,
            },
            {
              label: "Total",
              value: assignments.length,
              bg: "bg-linear-to-br from-gray-50 to-white",
              iconBg: "bg-gray-500",
              text: "text-gray-700",
              icon: <ClipboardList className="w-4 h-4" />,
            },
          ].map((s) => (
            <div
              key={s.label}
              className={`${s.bg} rounded-2xl border border-gray-100 p-3.5 flex items-center gap-3`}
            >
              <div
                className={`w-9 h-9 ${s.iconBg} rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm`}
              >
                {s.icon}
              </div>
              <div>
                <p className={`text-lg font-black ${s.text}`}>{s.value}</p>
                <p className="text-xs text-gray-400">{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Search */}
        <div className="relative">
          <Filter className="w-4 h-4 text-gray-300 absolute inset-s-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter assignments..."
            className="w-full pl-8 pr-4 py-2.5 text-sm border border-gray-200 rounded-xl outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100 transition-all"
          />
        </div>

        {/* Cards grid */}
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-sky-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-sky-100 flex items-center justify-center">
              <ClipboardList className="w-7 h-7 text-sky-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              No assignments found
            </p>
            <p className="text-xs text-gray-400">
              Try adjusting your search filters
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {filtered.map((a) => (
              <AssignmentCard
                key={`${a.id}-${a.student_id ?? "student"}`}
                title={a.title}
                courseName={a.course_name ?? null}
                studentName={a.student_name ?? null}
                dueDate={a.due_date ?? null}
                status={getParentAssignmentTaskStatus(a)}
                maxScore={a.max_score ?? null}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PendingAssignments() {
  const { t } = useTranslation();
  const {
    data: assignments = [],
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useParentAssignments();
  const navigate = useNavigate();

  const pending = useMemo(
    () =>
      assignments
        .filter((a) => !isParentAssignmentCompleted(a))
        .sort((a, b) => {
          const da = a.due_date ? new Date(a.due_date).getTime() : Infinity;
          const db = b.due_date ? new Date(b.due_date).getTime() : Infinity;
          return da - db;
        }),
    [assignments],
  );

  const overdue = pending.filter(
    (a) => a.due_date && new Date(a.due_date) < new Date(),
  );
  const upcoming = pending.filter(
    (a) => !a.due_date || new Date(a.due_date) >= new Date(),
  );

  if (isLoading) {
    return (
      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-44 bg-gray-100 rounded-2xl animate-pulse" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <ParentDataErrorState
        title={t("parent.assignments.errorTitle", "Assignments unavailable")}
        description={t(
          "parent.assignments.errorDescription",
          "Your children's assignment list could not be loaded right now.",
        )}
        retryLabel={t("common.retry", "Retry")}
        isFetching={isFetching}
        onRetry={() => void refetch()}
        tone="sky"
      />
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 flex items-center justify-center shadow-sm">
              <Clock className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Pending Assignments
              </h1>
              <p className="text-xs text-gray-400">
                {pending.length} awaiting completion
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate("/p/assignments/all-assignments")}
            className="text-xs text-sky-600 font-semibold hover:underline cursor-pointer"
          >
            View all -&gt;
          </button>
        </div>

        {pending.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-emerald-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7 text-emerald-400" />
            </div>
            <p className="text-emerald-700 font-bold">All caught up!</p>
            <p className="text-sm text-emerald-500">No pending assignments</p>
          </div>
        ) : (
          <>
            {overdue.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-7 h-7 rounded-lg bg-red-500 flex items-center justify-center shadow-sm">
                    <AlertTriangle className="w-3.5 h-3.5 text-white" />
                  </div>
                  <h2 className="text-sm font-bold text-red-600">
                    Overdue ({overdue.length})
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {overdue.map((a) => (
                    <AssignmentCard
                      key={`${a.id}-${a.student_id ?? "student"}`}
                      title={a.title}
                      courseName={a.course_name ?? null}
                      studentName={a.student_name ?? null}
                      dueDate={a.due_date ?? null}
                      status={getParentAssignmentTaskStatus(a)}
                      maxScore={a.max_score ?? null}
                    />
                  ))}
                </div>
              </div>
            )}

            {upcoming.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-7 h-7 rounded-lg bg-amber-500 flex items-center justify-center shadow-sm">
                    <Clock className="w-3.5 h-3.5 text-white" />
                  </div>
                  <h2 className="text-sm font-bold text-amber-700">
                    Upcoming ({upcoming.length})
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {upcoming.map((a) => (
                    <AssignmentCard
                      key={`${a.id}-${a.student_id ?? "student"}`}
                      title={a.title}
                      courseName={a.course_name ?? null}
                      studentName={a.student_name ?? null}
                      dueDate={a.due_date ?? null}
                      status={getParentAssignmentTaskStatus(a)}
                      maxScore={a.max_score ?? null}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const componentMap: Record<string, ComponentType> = {
  "all-assignments": AllAssignments,
  pending: PendingAssignments,
};

export default function ParentAssignments() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/p/assignments/all-assignments", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full"
    >
      <ActiveComponent />
    </motion.div>
  );
}
