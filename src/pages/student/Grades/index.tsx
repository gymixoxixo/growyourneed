import { zodResolver } from "@hookform/resolvers/zod";
import {
  Award,
  BarChart2,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  RefreshCw,
  SendHorizontal,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo } from "react";
import type { ComponentType } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import type { StudentGrade } from "../../../hooks/student/useStudentGrades";
import { useStudentGrades } from "../../../hooks/student/useStudentGrades";
import {
  useRequestTranscript,
  useTranscriptRequests,
} from "../../../hooks/student/useStudentTranscriptRequests";
import type {
  StudentTranscriptRequest,
  StudentTranscriptRequestPayload,
  StudentTranscriptRequestStatus,
} from "../../../hooks/student/useStudentTranscriptRequests";
import {
  studentTranscriptNotesMaxLength,
  studentTranscriptPurposeMaxLength,
} from "../../../../shared/student-transcript-requests";

function letterFromScore(score: number | null, grade: string): string {
  if (grade && /^[A-F]/.test(grade)) return grade.charAt(0);
  if (score == null) return "-";
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 60) return "D";
  return "F";
}

interface GradeStyle {
  bg: string;
  text: string;
  bar: string;
  glow: string;
}

function gradeStyle(letter: string): GradeStyle {
  switch (letter) {
    case "A":
      return {
        bg: "bg-emerald-50",
        text: "text-emerald-700",
        bar: "bg-emerald-500",
        glow: "ring-emerald-200",
      };
    case "B":
      return {
        bg: "bg-indigo-50",
        text: "text-indigo-700",
        bar: "bg-indigo-500",
        glow: "ring-indigo-200",
      };
    case "C":
      return {
        bg: "bg-amber-50",
        text: "text-amber-700",
        bar: "bg-amber-500",
        glow: "ring-amber-200",
      };
    case "D":
      return {
        bg: "bg-orange-50",
        text: "text-orange-700",
        bar: "bg-orange-500",
        glow: "ring-orange-200",
      };
    case "F":
      return {
        bg: "bg-red-50",
        text: "text-red-700",
        bar: "bg-red-500",
        glow: "ring-red-200",
      };
    default:
      return {
        bg: "bg-gray-50",
        text: "text-gray-600",
        bar: "bg-gray-400",
        glow: "ring-gray-200",
      };
  }
}

function publishStatusLabel(
  status: StudentGrade["publish_status"],
  t: ReturnType<typeof useTranslation>["t"],
) {
  return status === "finalized"
    ? t("student.grades.status.finalized", "Finalized")
    : t("student.grades.status.published", "Published");
}

function GpaRing({
  avg,
  gradeLabel,
}: {
  avg: number;
  gradeLabel: string;
}) {
  const r = 44;
  const circ = 2 * Math.PI * r;
  const fill = Math.min((avg / 100) * circ, circ);
  const color =
    avg >= 85
      ? "#10b981"
      : avg >= 70
        ? "#6366f1"
        : avg >= 55
          ? "#f59e0b"
          : "#ef4444";
  const letter = letterFromScore(avg, "");

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative h-24 w-24">
        <svg className="h-full w-full -rotate-90">
          <circle
            cx="48"
            cy="48"
            r={r}
            fill="none"
            stroke="#f3f4f6"
            strokeWidth="8"
          />
          <circle
            cx="48"
            cy="48"
            r={r}
            fill="none"
            strokeWidth="8"
            strokeDasharray={`${fill} ${circ}`}
            strokeLinecap="round"
            stroke={color}
            className="transition-all duration-1000"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-black text-gray-900">
            {avg.toFixed(0)}
          </span>
          <span className="-mt-0.5 text-xs text-gray-400">/ 100</span>
        </div>
      </div>
      <span
        className={`mt-2 rounded-full px-3 py-0.5 text-sm font-bold ${
          gradeStyle(letter).bg
        } ${gradeStyle(letter).text}`}
      >
        {gradeLabel} {letter}
      </span>
    </div>
  );
}

function GradeCard({ grade }: { grade: StudentGrade }) {
  const { t } = useTranslation();
  const score = grade.score ?? 0;
  const letter = letterFromScore(grade.score, grade.grade);
  const st = gradeStyle(letter);
  const scoreLabel =
    grade.score === null
      ? t("common.na", "N/A")
      : t("student.grades.score_value", "{{score}}%", {
          score: grade.score,
        });
  const categoryLabel =
    grade.category_name ??
    t("student.grades.uncategorized", "Uncategorized");

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className={`-mx-5 -mt-5 mb-4 h-1 ${st.bar}`} />

      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold leading-snug text-gray-900">
            {grade.course_name ?? "-"}
          </h3>
          <p className="mt-0.5 text-xs text-gray-400">
            {grade.semester ?? t("student.grades.no_semester", "No semester")}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-xl px-3 py-1 text-xl font-black ${st.bg} ${st.text} ring-2 ${st.glow}`}
        >
          {letter}
        </span>
      </div>

      <div className="mb-3">
        <div className="mb-1 flex justify-between text-xs">
          <span className="text-gray-400">
            {t("student.grades.score", "Score")}
          </span>
          <span className="font-semibold text-gray-700">{scoreLabel}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-gray-100">
          <div
            className={`h-full rounded-full ${st.bar} transition-all duration-700`}
            style={{ width: `${Math.max(0, Math.min(score, 100))}%` }}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-gray-50 px-2 py-1 font-semibold text-gray-500">
          {categoryLabel}
        </span>
        {grade.category_weight !== null ? (
          <span className="rounded-full bg-indigo-50 px-2 py-1 font-semibold text-indigo-700">
            {t("student.grades.category_weight", "{{weight}}% category", {
              weight: grade.category_weight,
            })}
          </span>
        ) : null}
        {grade.weight !== null ? (
          <span className="rounded-full bg-slate-50 px-2 py-1 font-semibold text-slate-600">
            {t("student.grades.grade_weight", "Weight {{weight}}", {
              weight: grade.weight,
            })}
          </span>
        ) : null}
        <span
          className={`rounded-full px-2 py-1 font-semibold ${
            grade.publish_status === "finalized"
              ? "bg-emerald-50 text-emerald-700"
              : "bg-sky-50 text-sky-700"
          }`}
        >
          {publishStatusLabel(grade.publish_status, t)}
        </span>
      </div>

      {grade.comments ? (
        <div className="mt-3 flex items-center justify-between text-xs">
          <span className="line-clamp-2 text-gray-400">
            {grade.comments}
          </span>
        </div>
      ) : null}
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-2xl border border-gray-100 bg-white p-5">
      <div className="-mx-5 -mt-5 mb-4 h-1 bg-gray-100" />
      <div className="mb-4 flex justify-between">
        <div className="flex-1 space-y-1">
          <div className="h-4 w-2/3 rounded bg-gray-100" />
          <div className="h-3 w-1/3 rounded bg-gray-100" />
        </div>
        <div className="h-10 w-12 rounded-xl bg-gray-100" />
      </div>
      <div className="mb-3 h-2 rounded-full bg-gray-100" />
      <div className="flex justify-between">
        <div className="h-3 w-1/4 rounded bg-gray-100" />
        <div className="h-3 w-1/3 rounded bg-gray-100" />
      </div>
    </div>
  );
}

function MyGrades() {
  const { t } = useTranslation();
  const { data: grades, isLoading, isError, refetch } = useStudentGrades();
  const list = grades ?? [];

  const avg = useMemo(() => {
    const scored = list.filter((g) => g.score != null);
    if (!scored.length) return 0;
    return scored.reduce((s, g) => s + (g.score ?? 0), 0) / scored.length;
  }, [list]);

  const countByLetter = useMemo(() => {
    const map: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, F: 0 };
    list.forEach((g) => {
      const letter = letterFromScore(g.score, g.grade);
      if (letter in map) map[letter]++;
    });
    return map;
  }, [list]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500 shadow-sm">
            <BarChart2 className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              {t("student.grades.title", "My grades")}
            </h1>
            <p className="mt-0.5 text-xs text-gray-400">
              {t("student.grades.record_count", "{{count}} grade records", {
                count: list.length,
              })}
            </p>
          </div>
        </div>

        {!isLoading && !isError && list.length > 0 && (
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="flex flex-col items-center gap-8 md:flex-row">
              <GpaRing avg={avg} gradeLabel={t("student.grades.grade", "Grade")} />
              <div className="grid w-full flex-1 grid-cols-5 gap-2">
                {(["A", "B", "C", "D", "F"] as const).map((letter) => {
                  const st = gradeStyle(letter);
                  return (
                    <div key={letter} className={`${st.bg} rounded-xl p-3 text-center`}>
                      <p className={`text-xl font-black ${st.text}`}>
                        {countByLetter[letter]}
                      </p>
                      <p className={`text-xs font-bold ${st.text}`}>{letter}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <SkeletonCard key={index} />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-2xl border border-red-100 bg-red-50 px-6 py-16 text-center">
            <BarChart2 className="mx-auto mb-3 h-10 w-10 text-red-300" />
            <p className="text-sm font-semibold text-red-800">
              {t("student.grades.load_failed", "Could not load grades")}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mx-auto mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-red-700 shadow-sm hover:bg-red-100"
            >
              <RefreshCw className="h-4 w-4" />
              {t("common.retry", "Retry")}
            </button>
          </div>
        ) : list.length === 0 ? (
          <div className="rounded-2xl border border-gray-100 bg-white py-20 text-center">
            <BarChart2 className="mx-auto mb-3 h-10 w-10 text-gray-200" />
            <p className="text-sm font-medium text-gray-500">
              {t("student.grades.empty", "No grades available yet")}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {list.map((grade) => (
              <GradeCard key={grade.id} grade={grade} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

const optionalTextSchema = (maxLength: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim().length === 0
        ? undefined
        : value,
    z.string().trim().max(maxLength).optional(),
  );

const transcriptRequestFormSchema = z.object({
  purpose: z
    .string()
    .trim()
    .min(1, "Purpose is required")
    .max(studentTranscriptPurposeMaxLength),
  notes: optionalTextSchema(studentTranscriptNotesMaxLength),
});

type TranscriptRequestFormValues = z.infer<
  typeof transcriptRequestFormSchema
>;

function emptyTranscriptRequestDefaults(): TranscriptRequestFormValues {
  return {
    purpose: "",
    notes: "",
  };
}

function toTranscriptPayload(
  values: TranscriptRequestFormValues,
): StudentTranscriptRequestPayload {
  const payload: StudentTranscriptRequestPayload = {
    purpose: values.purpose.trim(),
  };
  const notes = values.notes?.trim();
  if (notes) {
    payload.notes = notes;
  }
  return payload;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function statusLabel(
  status: StudentTranscriptRequestStatus,
  t: (key: string, fallback: string) => string,
) {
  const labels: Record<StudentTranscriptRequestStatus, string> = {
    pending: t("student.transcript.status.pending", "Pending"),
    processing: t("student.transcript.status.processing", "Processing"),
    ready: t("student.transcript.status.ready", "Ready"),
    delivered: t("student.transcript.status.delivered", "Delivered"),
  };
  return labels[status];
}

function statusClass(status: StudentTranscriptRequestStatus) {
  switch (status) {
    case "pending":
      return "bg-amber-50 text-amber-700";
    case "processing":
      return "bg-indigo-50 text-indigo-700";
    case "ready":
      return "bg-emerald-50 text-emerald-700";
    case "delivered":
      return "bg-gray-100 text-gray-700";
  }
}

function RequestTranscriptForm() {
  const { t } = useTranslation();
  const requestTranscript = useRequestTranscript();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TranscriptRequestFormValues>({
    resolver: zodResolver(transcriptRequestFormSchema),
    defaultValues: emptyTranscriptRequestDefaults(),
  });
  const isSaving = requestTranscript.isPending || isSubmitting;

  const onSubmit = handleSubmit(async (values) => {
    try {
      await requestTranscript.mutateAsync(toTranscriptPayload(values));
      toast.success(
        t(
          "student.transcript.request_saved",
          "Transcript request submitted",
        ),
      );
      reset(emptyTranscriptRequestDefaults());
    } catch {
      toast.error(
        t(
          "student.transcript.request_failed",
          "Could not submit transcript request",
        ),
      );
    }
  });

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"
    >
      <div className="mb-4 flex items-center gap-2">
        <SendHorizontal className="h-5 w-5 text-indigo-500" />
        <div>
          <h2 className="text-sm font-black text-gray-900">
            {t("student.transcript.request_title", "Request transcript")}
          </h2>
          <p className="mt-0.5 text-xs text-gray-400">
            {t(
              "student.transcript.request_hint",
              "Send a transcript request to the school office.",
            )}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-600">
            {t("student.transcript.purpose", "Purpose")}
          </label>
          <input
            {...register("purpose")}
            placeholder={t(
              "student.transcript.purpose_placeholder",
              "College application, scholarship, transfer",
            )}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
          />
          {errors.purpose?.message && (
            <p className="mt-1 text-xs font-medium text-red-600">
              {errors.purpose.message}
            </p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-600">
            {t("student.transcript.notes", "Notes")}
          </label>
          <textarea
            {...register("notes")}
            rows={3}
            placeholder={t(
              "student.transcript.notes_placeholder",
              "Delivery details or recipient instructions",
            )}
            className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
          />
          {errors.notes?.message && (
            <p className="mt-1 text-xs font-medium text-red-600">
              {errors.notes.message}
            </p>
          )}
        </div>
      </div>

      <button
        type="submit"
        disabled={isSaving}
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-600 disabled:opacity-60"
      >
        {isSaving ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <SendHorizontal className="h-4 w-4" />
        )}
        {isSaving
          ? t("common.saving", "Saving")
          : t("student.transcript.submit_request", "Submit request")}
      </button>
    </form>
  );
}

function TranscriptRequestCard({
  request,
}: {
  request: StudentTranscriptRequest;
}) {
  const { t } = useTranslation();
  const isClosed =
    request.status === "ready" || request.status === "delivered";

  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-gray-900">{request.purpose}</p>
          <p className="mt-1 text-xs text-gray-400">
            {t("student.transcript.requested_on", "Requested {{date}}", {
              date: formatDate(request.created_at),
            })}
          </p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-bold ${statusClass(
            request.status,
          )}`}
        >
          {isClosed ? (
            <CheckCircle2 className="h-3 w-3" />
          ) : (
            <Clock className="h-3 w-3" />
          )}
          {statusLabel(request.status, t)}
        </span>
      </div>
      {request.notes && (
        <p className="mt-3 rounded-xl bg-gray-50 px-3 py-2 text-xs leading-5 text-gray-500">
          {request.notes}
        </p>
      )}
    </div>
  );
}

function TranscriptRequestsPanel() {
  const { t } = useTranslation();
  const {
    data: requests = [],
    isLoading,
    isError,
    refetch,
  } = useTranscriptRequests();

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-black text-gray-900">
            {t("student.transcript.requests_title", "Request history")}
          </h2>
          <p className="mt-0.5 text-xs text-gray-400">
            {t(
              "student.transcript.requests_count",
              "{{count}} request(s)",
              { count: requests.length },
            )}
          </p>
        </div>
        {isError && (
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-red-700 shadow-sm hover:bg-red-50"
          >
            <RefreshCw className="h-4 w-4" />
            {t("common.retry", "Retry")}
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="rounded-2xl border border-gray-100 bg-white p-4"
            >
              <div className="h-4 w-2/3 animate-pulse rounded bg-gray-100" />
              <div className="mt-2 h-3 w-1/3 animate-pulse rounded bg-gray-100" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-red-100 bg-red-50 px-5 py-8 text-center">
          <FileText className="mx-auto mb-3 h-9 w-9 text-red-300" />
          <p className="text-sm font-semibold text-red-800">
            {t(
              "student.transcript.requests_load_failed",
              "Could not load transcript requests",
            )}
          </p>
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-2xl border border-gray-100 bg-white px-5 py-8 text-center">
          <FileText className="mx-auto mb-3 h-9 w-9 text-gray-200" />
          <p className="text-sm font-semibold text-gray-600">
            {t(
              "student.transcript.requests_empty",
              "No transcript requests yet",
            )}
          </p>
          <p className="mt-1 text-xs text-gray-400">
            {t(
              "student.transcript.requests_empty_hint",
              "Submitted requests will appear here with their status.",
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((request) => (
            <TranscriptRequestCard key={request.id} request={request} />
          ))}
        </div>
      )}
    </div>
  );
}

function TranscriptTable({
  grades,
  isLoading,
  isError,
  onRetry,
}: {
  grades: StudentGrade[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
      {isLoading ? (
        <div className="space-y-3 p-6">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="h-12 animate-pulse rounded-xl bg-gray-50"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="p-12 text-center text-red-700">
          <Award className="mx-auto mb-3 h-10 w-10 text-red-300" />
          <p className="text-sm font-semibold">
            {t(
              "student.transcript.records_load_failed",
              "Could not load transcript records",
            )}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="mx-auto mt-4 inline-flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
          >
            <RefreshCw className="h-4 w-4" />
            {t("common.retry", "Retry")}
          </button>
        </div>
      ) : grades.length === 0 ? (
        <div className="p-12 text-center text-gray-400">
          <Award className="mx-auto mb-3 h-10 w-10 opacity-40" />
          <p>{t("student.transcript.empty", "No transcript records")}</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/60">
                {[
                  t("student.transcript.course", "Course"),
                  t("student.transcript.grade", "Grade"),
                  t("student.transcript.score", "Score"),
                  t("student.transcript.semester", "Semester"),
                  t("student.transcript.comments", "Comments"),
                ].map((heading) => (
                  <th
                    key={heading}
                    className="px-5 py-3 text-start text-xs font-bold uppercase tracking-wider text-gray-500"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {grades.map((grade) => {
                const letter = letterFromScore(grade.score, grade.grade);
                const st = gradeStyle(letter);
                return (
                  <tr key={grade.id} className="transition-colors hover:bg-gray-50">
                    <td className="px-5 py-3 font-semibold text-gray-800">
                      {grade.course_name ?? "-"}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`rounded-lg px-2.5 py-0.5 text-xs font-extrabold ${st.bg} ${st.text}`}
                      >
                        {letter}
                      </span>
                    </td>
                    <td className="px-5 py-3 font-bold text-gray-700">
                      {grade.score != null ? `${grade.score}%` : "-"}
                    </td>
                    <td className="px-5 py-3 text-gray-500">
                      {grade.semester ?? "-"}
                    </td>
                    <td className="px-5 py-3 text-xs text-gray-400">
                      {grade.comments ?? "-"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Transcript() {
  const { t } = useTranslation();
  const {
    data: grades,
    isLoading,
    isError,
    refetch,
  } = useStudentGrades();
  const list = grades ?? [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500 shadow-sm">
            <FileText className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              {t("student.transcript.title", "Transcript")}
            </h1>
            <p className="mt-0.5 text-xs text-gray-400">
              {t("student.transcript.record_count", "{{count}} records", {
                count: list.length,
              })}
            </p>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
            <TranscriptTable
              grades={list}
              isLoading={isLoading}
              isError={isError}
              onRetry={() => void refetch()}
            />
          </div>
          <div className="space-y-5">
            <RequestTranscriptForm />
            <TranscriptRequestsPanel />
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export const studentGradesViewKeys = ["my-grades", "transcript"] as const;

type StudentGradesViewKey = (typeof studentGradesViewKeys)[number];

const studentGradesViewKeySet: ReadonlySet<string> = new Set(
  studentGradesViewKeys,
);

function isStudentGradesViewKey(value: string): value is StudentGradesViewKey {
  return studentGradesViewKeySet.has(value);
}

const componentMap: Record<StudentGradesViewKey, ComponentType> = {
  "my-grades": MyGrades,
  transcript: Transcript,
};

export default function StudentGrades() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = isStudentGradesViewKey(slug)
    ? componentMap[slug]
    : null;

  useEffect(() => {
    if (!isStudentGradesViewKey(slug)) {
      navigate("/s/grades/my-grades", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
