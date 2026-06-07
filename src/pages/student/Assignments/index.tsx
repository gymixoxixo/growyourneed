import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  FileText,
  FileUp,
  Loader2,
  RefreshCw,
  Send,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import type { ComponentType } from "react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import {
  isStudentAssignmentCompleted,
  useStudentAssignments,
  useSubmitStudentAssignment,
  type StudentAssignment,
  type StudentAssignmentSubmissionStatus,
} from "../../../hooks/student/useStudentAssignments";
import {
  getSafeStudentAssignmentSubmissionFileUrl,
  studentAssignmentSubmissionTextMaxLength,
} from "../../../../shared/student-assignments";

type FilterStatus = "all" | "pending" | "overdue" | "submitted" | "graded";

const submitAssignmentSchema = z.object({
  assignment_id: z.string().uuid("Choose an assignment"),
  text_content: z.string().max(studentAssignmentSubmissionTextMaxLength),
});

type SubmitAssignmentFormValues = z.infer<typeof submitAssignmentSchema>;

function emptySubmissionDefaults(): SubmitAssignmentFormValues {
  return {
    assignment_id: "",
    text_content: "",
  };
}

function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  const due = new Date(dateStr);
  if (Number.isNaN(due.getTime())) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    due.setHours(23, 59, 59, 999);
  }
  return Math.ceil((due.getTime() - Date.now()) / 86400000);
}

function formatDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function statusLabel(
  status: "pending" | StudentAssignmentSubmissionStatus,
  t: (key: string, fallback: string) => string,
) {
  const labels: Record<"pending" | StudentAssignmentSubmissionStatus, string> =
    {
      pending: t("student.assignments.status.pending", "Pending"),
      submitted: t("student.assignments.status.submitted", "Submitted"),
      graded: t("student.assignments.status.graded", "Graded"),
      returned: t("student.assignments.status.returned", "Returned"),
      late: t("student.assignments.status.late", "Late"),
    };
  return labels[status];
}

function dueBadge(
  assignment: StudentAssignment,
  t: (key: string, fallback: string, options?: Record<string, number>) => string,
): { label: string; className: string } {
  const days = daysUntil(assignment.due_date);

  if (assignment.status !== "pending") {
    return {
      label: statusLabel(assignment.status, t),
      className: "bg-emerald-50 text-emerald-700",
    };
  }

  if (days === null) {
    return {
      label: t("student.assignments.no_due", "No due date"),
      className: "bg-gray-50 text-gray-600",
    };
  }

  if (days < 0) {
    return {
      label: t("student.assignments.overdue_days", "{{count}}d overdue", {
        count: Math.abs(days),
      }),
      className: "bg-red-50 text-red-700",
    };
  }

  if (days === 0) {
    return {
      label: t("student.assignments.due_today", "Due today"),
      className: "bg-amber-50 text-amber-700",
    };
  }

  return {
    label: t("student.assignments.days_left", "{{count}}d left", {
      count: days,
    }),
    className:
      days <= 3 ? "bg-orange-50 text-orange-700" : "bg-sky-50 text-sky-700",
  };
}

function isOverduePending(assignment: StudentAssignment) {
  const days = daysUntil(assignment.due_date);
  return days !== null && days < 0 && !isStudentAssignmentCompleted(assignment);
}

function canSubmitAssignment(assignment: StudentAssignment) {
  return (
    assignment.assignment_status === "active" &&
    !isStudentAssignmentCompleted(assignment)
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs font-semibold text-red-600">{message}</p>;
}

function LoadingCards() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="rounded-lg border border-gray-100 bg-white p-5"
        >
          <div className="flex items-start justify-between">
            <div className="h-10 w-10 animate-pulse rounded-lg bg-gray-100" />
            <div className="h-6 w-20 animate-pulse rounded-full bg-gray-100" />
          </div>
          <div className="mt-4 h-4 w-3/4 animate-pulse rounded bg-gray-100" />
          <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-gray-100" />
          <div className="mt-5 h-9 animate-pulse rounded bg-gray-100" />
        </div>
      ))}
    </div>
  );
}

function LoadingPanel() {
  return (
    <div className="flex justify-center rounded-lg border border-gray-100 bg-white py-16">
      <Loader2 className="h-7 w-7 animate-spin text-indigo-500" />
    </div>
  );
}

function ErrorState({
  title,
  onRetry,
}: {
  title: string;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-red-100 bg-red-50 px-6 py-14 text-center">
      <AlertCircle className="h-10 w-10 text-red-300" />
      <p className="text-sm font-semibold text-red-800">{title}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-red-700 shadow-sm hover:bg-red-100"
      >
        <RefreshCw className="h-4 w-4" />
        {t("common.retry", "Retry")}
      </button>
    </div>
  );
}

function EmptyState({
  title,
  hint,
  icon,
}: {
  title: string;
  hint: string;
  icon: "assignments" | "submit";
}) {
  const Icon = icon === "submit" ? Send : ClipboardList;
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-gray-100 bg-white px-6 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-gray-50">
        <Icon className="h-7 w-7 text-gray-300" />
      </div>
      <p className="text-sm font-semibold text-gray-700">{title}</p>
      <p className="max-w-sm text-xs text-gray-500">{hint}</p>
    </div>
  );
}

function AssignmentCard({ assignment }: { assignment: StudentAssignment }) {
  const { t } = useTranslation();
  const badge = dueBadge(assignment, t);
  const dueDate = formatDate(assignment.due_date);
  const submittedAt = formatDate(assignment.submitted_at);
  const completed = isStudentAssignmentCompleted(assignment);
  const overdue = isOverduePending(assignment);
  const submittedText = assignment.submission_text_content?.trim() ?? "";
  const submittedFileUrl = getSafeStudentAssignmentSubmissionFileUrl(
    assignment.submission_file_url,
  );
  const hasSubmittedEvidence = Boolean(submittedText || submittedFileUrl);

  return (
    <article className="rounded-lg border border-gray-100 bg-white p-5 shadow-sm transition hover:shadow-md">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-600">
          <ClipboardList className="h-5 w-5 text-white" />
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${badge.className}`}
        >
          {badge.label}
        </span>
      </div>

      <h3
        className={`text-sm font-bold leading-snug ${
          completed ? "text-gray-500" : "text-gray-900"
        }`}
      >
        {assignment.title}
      </h3>
      <p className="mt-1 text-xs text-gray-500">
        {assignment.course_name ??
          t("student.assignments.course_fallback", "Course")}
      </p>

      {assignment.description && (
        <p className="mt-3 line-clamp-3 text-sm text-gray-600">
          {assignment.description}
        </p>
      )}

      <div className="mt-5 space-y-2 border-t border-gray-100 pt-4 text-xs text-gray-500">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" />
            {dueDate
              ? t("student.assignments.due_date", "Due {{date}}", {
                  date: dueDate,
                })
              : t("student.assignments.no_due", "No due date")}
          </span>
          {assignment.max_score !== null && (
            <span className="font-semibold text-gray-700">
              {t("student.assignments.points", "{{count}} pts", {
                count: assignment.max_score,
              })}
            </span>
          )}
        </div>

        {submittedAt && (
          <div className="flex items-center gap-1.5 text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {t("student.assignments.submitted_at", "Submitted {{date}}", {
              date: submittedAt,
            })}
          </div>
        )}

        {assignment.submission_score !== null && (
          <div className="font-semibold text-gray-700">
            {t("student.assignments.score", "Score: {{count}}", {
              count: assignment.submission_score,
            })}
          </div>
        )}
      </div>

      {assignment.submission_feedback && (
        <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          {assignment.submission_feedback}
        </p>
      )}

      {hasSubmittedEvidence && (
        <div className="mt-3 space-y-2 rounded-lg border border-indigo-100 bg-indigo-50/60 px-3 py-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-indigo-700">
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            {t("student.assignments.submitted_work", "Submitted work")}
          </div>
          {submittedText ? (
            <p
              data-testid="student-assignment-submission-text"
              className="line-clamp-3 whitespace-pre-wrap text-xs leading-relaxed text-indigo-950"
            >
              {submittedText}
            </p>
          ) : null}
          {submittedFileUrl ? (
            <a
              href={submittedFileUrl}
              target="_blank"
              rel="noreferrer"
              data-testid="student-assignment-submission-file"
              className="inline-flex max-w-full items-center gap-2 rounded-full border border-indigo-200 bg-white px-3 py-1.5 text-xs font-bold text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-50"
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {t(
                  "student.assignments.open_submission_file",
                  "Open attached file",
                )}
              </span>
            </a>
          ) : null}
        </div>
      )}

      {overdue && (
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          <AlertCircle className="h-4 w-4" />
          {t(
            "student.assignments.overdue_hint",
            "This assignment is overdue and still open.",
          )}
        </div>
      )}
    </article>
  );
}

function assignmentSummary(assignments: StudentAssignment[]) {
  const overdue = assignments.filter(isOverduePending);
  const pending = assignments.filter(
    (assignment) =>
      !isStudentAssignmentCompleted(assignment) && !isOverduePending(assignment),
  );
  const submitted = assignments.filter(
    (assignment) =>
      assignment.status === "submitted" ||
      assignment.status === "late" ||
      assignment.status === "returned",
  );
  const graded = assignments.filter(
    (assignment) => assignment.status === "graded",
  );
  return { overdue, pending, submitted, graded };
}

function MyAssignments() {
  const { t } = useTranslation();
  const {
    data: assignments = [],
    isLoading,
    isError,
    refetch,
  } = useStudentAssignments();
  const [filter, setFilter] = useState<FilterStatus>("all");
  const summary = useMemo(() => assignmentSummary(assignments), [assignments]);

  const filtered = useMemo(() => {
    if (filter === "all") return assignments;
    if (filter === "overdue") return summary.overdue;
    if (filter === "submitted") return summary.submitted;
    return assignments.filter((assignment) => assignment.status === filter);
  }, [assignments, filter, summary]);

  const statCards = [
    {
      key: "pending",
      label: t("student.assignments.summary.pending", "Pending"),
      value: summary.pending.length,
      icon: Clock,
      className: "bg-amber-50 text-amber-700",
    },
    {
      key: "overdue",
      label: t("student.assignments.summary.overdue", "Overdue"),
      value: summary.overdue.length,
      icon: AlertCircle,
      className: "bg-red-50 text-red-700",
    },
    {
      key: "submitted",
      label: t("student.assignments.summary.submitted", "Submitted"),
      value: summary.submitted.length,
      icon: Send,
      className: "bg-sky-50 text-sky-700",
    },
    {
      key: "graded",
      label: t("student.assignments.summary.graded", "Graded"),
      value: summary.graded.length,
      icon: CheckCircle2,
      className: "bg-emerald-50 text-emerald-700",
    },
  ];

  const filters: Array<{ key: FilterStatus; label: string }> = [
    { key: "all", label: t("student.assignments.filter.all", "All") },
    {
      key: "pending",
      label: t("student.assignments.filter.pending", "Pending"),
    },
    {
      key: "overdue",
      label: t("student.assignments.filter.overdue", "Overdue"),
    },
    {
      key: "submitted",
      label: t("student.assignments.filter.submitted", "Submitted"),
    },
    { key: "graded", label: t("student.assignments.filter.graded", "Graded") },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600 shadow-sm">
            <ClipboardList className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              {t("student.assignments.title", "My assignments")}
            </h1>
            <p className="mt-0.5 text-xs text-gray-500">
              {t("student.assignments.total_count", "{{count}} total", {
                count: assignments.length,
              })}
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {statCards.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.key}
                className="flex items-center gap-3 rounded-lg border border-gray-100 bg-white p-4 shadow-sm"
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${stat.className}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xl font-bold text-gray-900">
                    {stat.value}
                  </p>
                  <p className="text-xs text-gray-500">{stat.label}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2">
          {filters.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                filter === item.key
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {isLoading && <LoadingCards />}

        {isError && (
          <ErrorState
            title={t(
              "student.assignments.load_failed",
              "Could not load assignments",
            )}
            onRetry={() => void refetch()}
          />
        )}

        {!isLoading && !isError && filtered.length === 0 && (
          <EmptyState
            icon="assignments"
            title={t("student.assignments.empty_title", "No assignments")}
            hint={
              filter === "all"
                ? t(
                    "student.assignments.empty_all_hint",
                    "Assignments from your active courses will appear here.",
                  )
                : t(
                    "student.assignments.empty_filter_hint",
                    "No assignments match the selected filter.",
                  )
            }
          />
        )}

        {!isLoading && !isError && filtered.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((assignment) => (
              <AssignmentCard key={assignment.id} assignment={assignment} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

function Submit() {
  const { t } = useTranslation();
  const {
    data: assignments = [],
    isLoading,
    isError,
    refetch,
  } = useStudentAssignments();
  const submitAssignment = useSubmitStudentAssignment();
  const [selectedFile, setSelectedFile] = useState<File | undefined>();
  const [fileInputKey, setFileInputKey] = useState(0);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SubmitAssignmentFormValues>({
    resolver: zodResolver(submitAssignmentSchema),
    defaultValues: emptySubmissionDefaults(),
  });

  const pendingList = assignments.filter(canSubmitAssignment);
  const isSaving = submitAssignment.isPending || isSubmitting;

  const onSubmit = handleSubmit(async (values) => {
    const textContent = values.text_content.trim();
    if (!textContent && !selectedFile) {
      toast.error(
        t(
          "student.assignments.submit_missing_work",
          "Attach work or enter submission text before submitting.",
        ),
      );
      return;
    }

    try {
      await submitAssignment.mutateAsync({
        assignmentId: values.assignment_id,
        textContent,
        file: selectedFile,
      });
      toast.success(
        t("student.assignments.submitted_success", "Assignment submitted"),
      );
      reset(emptySubmissionDefaults());
      setSelectedFile(undefined);
      setFileInputKey((key) => key + 1);
    } catch {
      toast.error(
        t("student.assignments.submit_failed", "Failed to submit assignment"),
      );
    }
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto max-w-2xl">
        <div className="rounded-lg border border-gray-100 bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600 shadow-sm">
              <Send className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                {t("student.assignments.submit_title", "Submit assignment")}
              </h1>
              <p className="text-sm text-gray-500">
                {t(
                  "student.assignments.submit_subtitle",
                  "Send work for an open assignment.",
                )}
              </p>
            </div>
          </div>

          {isLoading && <LoadingPanel />}

          {isError && (
            <ErrorState
              title={t(
                "student.assignments.load_failed",
                "Could not load assignments",
              )}
              onRetry={() => void refetch()}
            />
          )}

          {!isLoading && !isError && pendingList.length === 0 && (
            <EmptyState
              icon="submit"
              title={t(
                "student.assignments.no_open_submissions",
                "No open assignments",
              )}
              hint={t(
                "student.assignments.no_open_submissions_hint",
                "Open assignments without a submission will appear here.",
              )}
            />
          )}

          {!isLoading && !isError && pendingList.length > 0 && (
            <>
              <div className="mb-4 flex items-center gap-2 rounded-lg border border-sky-100 bg-sky-50 p-3">
                <BookOpen className="h-4 w-4 shrink-0 text-sky-600" />
                <p className="text-xs font-semibold text-sky-800">
                  {t(
                    "student.assignments.pending_submission_count",
                    "{{count}} assignment(s) open for submission",
                    { count: pendingList.length },
                  )}
                </p>
              </div>

              <form className="space-y-4" onSubmit={onSubmit}>
                <div>
                  <label
                    htmlFor="assignment-id"
                    className="block text-sm font-semibold text-gray-700"
                  >
                    {t(
                      "student.assignments.form.assignment",
                      "Assignment",
                    )}
                  </label>
                  <select
                    id="assignment-id"
                    {...register("assignment_id")}
                    className="mt-2 w-full rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="">
                      {t(
                        "student.assignments.form.choose_assignment",
                        "Choose an assignment",
                      )}
                    </option>
                    {pendingList.map((assignment) => {
                      const dueDate = formatDate(assignment.due_date);
                      return (
                        <option key={assignment.id} value={assignment.id}>
                          {dueDate
                            ? t(
                                "student.assignments.form.assignment_option_due",
                                "{{title}} - due {{date}}",
                                {
                                  title: assignment.title,
                                  date: dueDate,
                                },
                              )
                            : assignment.title}
                        </option>
                      );
                    })}
                  </select>
                  <FieldError
                    message={
                      errors.assignment_id
                        ? t(
                            "student.assignments.form.assignment_error",
                            "Choose an assignment",
                          )
                        : undefined
                    }
                  />
                </div>

                <div>
                  <label
                    htmlFor="submission-text"
                    className="block text-sm font-semibold text-gray-700"
                  >
                    {t(
                      "student.assignments.form.submission_text",
                      "Submission text",
                    )}
                  </label>
                  <textarea
                    id="submission-text"
                    rows={5}
                    maxLength={studentAssignmentSubmissionTextMaxLength}
                    {...register("text_content")}
                    className="mt-2 w-full resize-none rounded-lg border border-gray-200 px-4 py-2.5 text-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <FieldError
                    message={
                      errors.text_content
                        ? t(
                            "student.assignments.form.text_error",
                            "Submission text is too long",
                          )
                        : undefined
                    }
                  />
                </div>

                <div className="rounded-lg border border-dashed border-gray-200 p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gray-50">
                        <FileUp className="h-5 w-5 text-gray-400" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-gray-700">
                          {selectedFile
                            ? selectedFile.name
                            : t(
                                "student.assignments.form.no_file",
                                "No file attached",
                              )}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          {t(
                            "student.assignments.form.file_hint",
                            "PDF, DOC, spreadsheet, text, or image up to 10 MB.",
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {selectedFile && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedFile(undefined);
                            setFileInputKey((key) => key + 1);
                          }}
                          className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                        >
                          <XCircle className="h-4 w-4" />
                          {t("common.remove", "Remove")}
                        </button>
                      )}
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                        <input
                          key={fileInputKey}
                          type="file"
                          className="sr-only"
                          accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.md,image/*"
                          onChange={(event) =>
                            setSelectedFile(event.target.files?.[0])
                          }
                        />
                        <FileUp className="h-4 w-4" />
                        {t("student.assignments.form.browse_file", "Browse")}
                      </label>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
                >
                  {isSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  {isSaving
                    ? t("student.assignments.submitting", "Submitting")
                    : t(
                        "student.assignments.submit_button",
                        "Submit assignment",
                      )}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export const studentAssignmentsViewKeys = ["my-assignments", "submit"] as const;

type StudentAssignmentsViewKey = (typeof studentAssignmentsViewKeys)[number];

const studentAssignmentsViewKeySet: ReadonlySet<string> = new Set(
  studentAssignmentsViewKeys,
);

function isStudentAssignmentsViewKey(
  value: string,
): value is StudentAssignmentsViewKey {
  return studentAssignmentsViewKeySet.has(value);
}

const componentMap: Record<StudentAssignmentsViewKey, ComponentType> = {
  "my-assignments": MyAssignments,
  submit: Submit,
};

export default function StudentAssignments() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = isStudentAssignmentsViewKey(slug)
    ? componentMap[slug]
    : null;

  useEffect(() => {
    if (!isStudentAssignmentsViewKey(slug)) {
      navigate("/s/assignments/my-assignments", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
