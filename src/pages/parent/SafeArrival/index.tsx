import {
  CheckCircle2,
  ClipboardList,
  Loader2,
  PlusCircle,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { ComponentType, FormEvent, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import ConfirmModal from "../../../components/ConfirmModal";
import {
  useCancelAbsence,
  useParentAbsences,
  useReportAbsence,
  type ParentAbsenceReason,
  type ParentAbsenceReport,
  type ParentAbsenceStatus,
} from "../../../hooks/parent";
import { useParentChildren } from "../../../hooks/parent/useParentChildren";
import {
  parentAbsenceNotesMaxLength,
  parentAbsenceReasons,
} from "../../../../shared/parent-absences";
import ParentDataErrorState from "../components/ParentDataErrorState";

interface AbsenceFormState {
  student_id: string;
  absence_date: string;
  reason: ParentAbsenceReason;
  notes: string;
}

const defaultAbsenceForm: AbsenceFormState = {
  student_id: "",
  absence_date: "",
  reason: "sick",
  notes: "",
};

const parentAbsenceReasonSet: ReadonlySet<string> = new Set(
  parentAbsenceReasons,
);

function isParentAbsenceReason(value: string): value is ParentAbsenceReason {
  return parentAbsenceReasonSet.has(value);
}

function statusBadge(status: ParentAbsenceStatus) {
  const map: Record<ParentAbsenceStatus, string> = {
    pending: "bg-amber-100 text-amber-700",
    confirmed: "bg-emerald-100 text-emerald-700",
    rejected: "bg-red-100 text-red-600",
  };
  return map[status];
}

function formatAbsenceDate(value: string, language: string) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
  }).format(date);
}

function SafeArrivalHero() {
  const { t } = useTranslation();

  return (
    <div className="bg-linear-to-br from-rose-600 to-pink-800 rounded-2xl p-5 text-white relative overflow-hidden">
      <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-10 pointer-events-none">
        <ShieldCheck className="w-36 h-36 absolute -inset-e-4 -top-4" />
      </div>
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
          <ShieldCheck className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-lg font-black">
            {t("parent.safe_arrival.report_title", "Report Absence")}
          </h1>
          <p className="text-rose-200 text-xs">
            {t(
              "parent.safe_arrival.report_subtitle",
              "Notify the school about your child's absence",
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

function reasonLabel(reason: ParentAbsenceReason, t: ReturnType<typeof useTranslation>["t"]) {
  const labels: Record<ParentAbsenceReason, string> = {
    sick: t("parent.safe_arrival.reason.sick", "Sick"),
    family: t("parent.safe_arrival.reason.family", "Family matter"),
    appointment: t("parent.safe_arrival.reason.appointment", "Appointment"),
    emergency: t("parent.safe_arrival.reason.emergency", "Emergency"),
    travel: t("parent.safe_arrival.reason.travel", "Travel"),
    other: t("parent.safe_arrival.reason.other", "Other"),
  };

  return labels[reason];
}

function statusLabel(status: ParentAbsenceStatus, t: ReturnType<typeof useTranslation>["t"]) {
  const labels: Record<ParentAbsenceStatus, string> = {
    pending: t("parent.safe_arrival.status.pending", "Pending"),
    confirmed: t("parent.safe_arrival.status.confirmed", "Confirmed"),
    rejected: t("parent.safe_arrival.status.rejected", "Rejected"),
  };

  return labels[status];
}

function ReportAbsence() {
  const { t } = useTranslation();
  const childrenQuery = useParentChildren();
  const reportAbsence = useReportAbsence();
  const [form, setForm] = useState<AbsenceFormState>(defaultAbsenceForm);

  const children = childrenQuery.data ?? [];

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!form.student_id || !form.absence_date) {
      toast.error(
        t(
          "parent.safe_arrival.validation.child_and_date",
          "Please select a child and date.",
        ),
      );
      return;
    }

    const trimmedNotes = form.notes.trim();
    reportAbsence.mutate(
      {
        student_id: form.student_id,
        absence_date: form.absence_date,
        reason: form.reason,
        notes: trimmedNotes || undefined,
      },
      {
        onSuccess: () => {
          toast.success(
            t(
              "parent.safe_arrival.report_success",
              "Absence report submitted.",
            ),
          );
          setForm(defaultAbsenceForm);
        },
        onError: (error) => {
          toast.error(
            error.message ||
              t(
                "parent.safe_arrival.report_error",
                "Absence report could not be submitted.",
              ),
          );
        },
      },
    );
  }

  if (childrenQuery.isError) {
    return (
      <ParentDataErrorState
        title={t(
          "parent.safe_arrival.children_error_title",
          "Children could not be loaded",
        )}
        description={t(
          "parent.safe_arrival.children_error_description",
          "Safe Arrival needs your linked children before you can report an absence.",
        )}
        retryLabel={t("common.retry", "Retry")}
        isFetching={childrenQuery.isFetching}
        onRetry={() => void childrenQuery.refetch()}
        tone="rose"
      />
    );
  }

  if (childrenQuery.isLoading) {
    return (
      <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
        <div className="max-w-lg mx-auto space-y-5">
          <div className="h-28 rounded-2xl bg-rose-100 animate-pulse" />
          <div className="h-80 rounded-2xl bg-white border border-gray-100 animate-pulse" />
        </div>
      </div>
    );
  }

  if (children.length === 0) {
    return (
      <div className="p-6 flex h-full items-center justify-center">
        <div className="w-full max-w-lg rounded-2xl border border-rose-100 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="text-lg font-black text-gray-950">
            {t("parent.safe_arrival.no_children_title", "No children linked")}
          </h1>
          <p className="mt-2 text-sm font-semibold text-gray-500">
            {t(
              "parent.safe_arrival.no_children_description",
              "Once the school links a child to your account, absence reporting will be available here.",
            )}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-lg mx-auto space-y-5">
        <SafeArrivalHero />
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-4"
        >
          <div className="space-y-1">
            <label
              htmlFor="safe-arrival-child"
              className="text-sm font-semibold text-gray-700"
            >
              {t("parent.safe_arrival.child_label", "Child")}
            </label>
            <select
              id="safe-arrival-child"
              value={form.student_id}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  student_id: event.target.value,
                }))
              }
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              required
            >
              <option value="">
                {t("parent.safe_arrival.child_placeholder", "Select child")}
              </option>
              {children.map((child) => (
                <option key={child.id} value={child.id}>
                  {child.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="safe-arrival-date"
              className="text-sm font-semibold text-gray-700"
            >
              {t("parent.safe_arrival.date_label", "Date of absence")}
            </label>
            <input
              id="safe-arrival-date"
              type="date"
              value={form.absence_date}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  absence_date: event.target.value,
                }))
              }
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              required
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="safe-arrival-reason"
              className="text-sm font-semibold text-gray-700"
            >
              {t("parent.safe_arrival.reason_label", "Reason")}
            </label>
            <select
              id="safe-arrival-reason"
              value={form.reason}
              onChange={(event) => {
                const nextReason = event.target.value;
                if (!isParentAbsenceReason(nextReason)) {
                  return;
                }
                setForm((current) => ({
                  ...current,
                  reason: nextReason,
                }));
              }}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
            >
              {parentAbsenceReasons.map((reason) => (
                <option key={reason} value={reason}>
                  {reasonLabel(reason, t)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="safe-arrival-notes"
              className="text-sm font-semibold text-gray-700"
            >
              {t("parent.safe_arrival.notes_label", "Notes")}
              <span className="text-gray-400 font-normal">
                {" "}
                {t("common.optional", "(optional)")}
              </span>
            </label>
            <textarea
              id="safe-arrival-notes"
              value={form.notes}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  notes: event.target.value,
                }))
              }
              rows={3}
              maxLength={parentAbsenceNotesMaxLength}
              placeholder={t(
                "parent.safe_arrival.notes_placeholder",
                "Any additional information",
              )}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-emerald-400"
            />
            <p className="text-end text-[11px] font-semibold text-gray-400">
              {t("parent.safe_arrival.notes_count", {
                defaultValue: "{{count}}/{{max}} characters",
                count: form.notes.length,
                max: parentAbsenceNotesMaxLength,
              })}
            </p>
          </div>

          <button
            type="submit"
            disabled={reportAbsence.isPending}
            className="w-full flex items-center justify-center gap-2 bg-emerald-500 text-white font-semibold rounded-xl py-2.5 hover:bg-emerald-600 transition disabled:opacity-60 cursor-pointer"
          >
            {reportAbsence.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <PlusCircle className="w-4 h-4" />
            )}
            {reportAbsence.isPending
              ? t("parent.safe_arrival.submitting", "Submitting")
              : t("parent.safe_arrival.submit", "Submit report")}
          </button>
        </form>
      </div>
    </div>
  );
}

function AbsenceHistorySkeleton() {
  return (
    <div className="p-4 space-y-3">
      {[1, 2, 3].map((item) => (
        <div
          key={item}
          className="h-20 bg-gray-100 rounded-2xl animate-pulse"
        />
      ))}
    </div>
  );
}

function AbsenceHistoryCard({
  report,
  language,
  isCancelPending,
  onCancel,
}: {
  report: ParentAbsenceReport;
  language: string;
  isCancelPending: boolean;
  onCancel: (report: ParentAbsenceReport) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-start justify-between gap-3">
      <div className="space-y-1 flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold text-gray-800 text-sm">
            {report.student_name ??
              t("parent.safe_arrival.unknown_student", "Unknown student")}
          </span>
          <span className="text-xs text-gray-400">
            {formatAbsenceDate(report.absence_date, language)}
          </span>
          <span
            className={`text-xs font-semibold px-2 py-0.5 rounded-full ${statusBadge(report.status)}`}
          >
            {statusLabel(report.status, t)}
          </span>
        </div>
        <p className="text-sm text-gray-600">
          {reasonLabel(report.reason, t)}
        </p>
        {report.notes ? (
          <p className="text-xs text-gray-400 break-words">{report.notes}</p>
        ) : null}
      </div>

      {report.status === "pending" ? (
        <button
          type="button"
          onClick={() => onCancel(report)}
          disabled={isCancelPending}
          title={t("parent.safe_arrival.cancel_report", "Cancel report")}
          aria-label={t("parent.safe_arrival.cancel_report", "Cancel report")}
          className="p-2 rounded-xl text-red-400 hover:bg-red-50 transition disabled:opacity-40"
        >
          {isCancelPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Trash2 className="w-4 h-4" />
          )}
        </button>
      ) : null}

      {report.status === "confirmed" ? (
        <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
      ) : null}
      {report.status === "rejected" ? (
        <XCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
      ) : null}
    </div>
  );
}

function AbsenceHistory() {
  const { t, i18n } = useTranslation();
  const reportsQuery = useParentAbsences();
  const cancelAbsence = useCancelAbsence();
  const [deleteTarget, setDeleteTarget] = useState<ParentAbsenceReport | null>(
    null,
  );

  const reports = reportsQuery.data ?? [];
  const reportCountLabel = useMemo(
    () =>
      t("parent.safe_arrival.report_count", {
        defaultValue: "{{count}} absence report",
        defaultValue_plural: "{{count}} absence reports",
        count: reports.length,
      }),
    [reports.length, t],
  );

  function confirmCancel() {
    if (!deleteTarget) {
      return;
    }

    cancelAbsence.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success(
          t("parent.safe_arrival.cancel_success", "Report cancelled."),
        );
        setDeleteTarget(null);
      },
      onError: (error) => {
        toast.error(
          error.message ||
            t(
              "parent.safe_arrival.cancel_error",
              "Report could not be cancelled.",
            ),
        );
      },
    });
  }

  if (reportsQuery.isError) {
    return (
      <ParentDataErrorState
        title={t(
          "parent.safe_arrival.history_error_title",
          "Absence reports could not be loaded",
        )}
        description={t(
          "parent.safe_arrival.history_error_description",
          "Try again to reload your Safe Arrival history.",
        )}
        retryLabel={t("common.retry", "Retry")}
        isFetching={reportsQuery.isFetching}
        onRetry={() => void reportsQuery.refetch()}
        tone="rose"
      />
    );
  }

  if (reportsQuery.isLoading) {
    return <AbsenceHistorySkeleton />;
  }

  if (reports.length === 0) {
    return (
      <div className="p-6 flex flex-col items-center gap-3 mt-10 bg-linear-to-br from-emerald-50 to-white rounded-2xl border border-gray-100 mx-4">
        <div className="w-14 h-14 rounded-2xl bg-emerald-100 flex items-center justify-center">
          <ClipboardList className="w-7 h-7 text-emerald-400" />
        </div>
        <p className="text-sm font-medium text-gray-500">
          {t(
            "parent.safe_arrival.history_empty_title",
            "No absence reports yet",
          )}
        </p>
        <p className="text-xs text-gray-400">
          {t(
            "parent.safe_arrival.history_empty_description",
            "Reports will appear here once submitted.",
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center shadow-sm">
            <ClipboardList className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              {t("parent.safe_arrival.history_title", "My reports")}
            </h1>
            <p className="text-xs text-gray-400">{reportCountLabel}</p>
          </div>
        </div>

        <div className="space-y-3">
          {reports.map((report) => (
            <AbsenceHistoryCard
              key={report.id}
              report={report}
              language={i18n.language}
              isCancelPending={
                cancelAbsence.isPending &&
                cancelAbsence.variables === report.id
              }
              onCancel={setDeleteTarget}
            />
          ))}
        </div>
      </div>

      <ConfirmModal
        isOpen={deleteTarget !== null}
        title={t(
          "parent.safe_arrival.cancel_confirm_title",
          "Cancel absence report?",
        )}
        message={
          deleteTarget
            ? t("parent.safe_arrival.cancel_confirm_message", {
                defaultValue:
                  "This will remove the pending absence report for {{student}} on {{date}}.",
                student:
                  deleteTarget.student_name ??
                  t(
                    "parent.safe_arrival.unknown_student",
                    "Unknown student",
                  ),
                date: formatAbsenceDate(
                  deleteTarget.absence_date,
                  i18n.language,
                ),
              })
            : ""
        }
        confirmLabel={t(
          "parent.safe_arrival.cancel_confirm_action",
          "Cancel report",
        )}
        cancelLabel={t("common.keep", "Keep")}
        closeLabel={t("common.close", "Close")}
        variant="danger"
        loading={cancelAbsence.isPending}
        onConfirm={confirmCancel}
        onClose={() => {
          if (!cancelAbsence.isPending) {
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}

export const parentSafeArrivalViewKeys = ["report", "history"] as const;

type ParentSafeArrivalViewKey = (typeof parentSafeArrivalViewKeys)[number];

const parentSafeArrivalViewKeySet: ReadonlySet<string> = new Set(
  parentSafeArrivalViewKeys,
);

function isParentSafeArrivalViewKey(
  value: string,
): value is ParentSafeArrivalViewKey {
  return parentSafeArrivalViewKeySet.has(value);
}

const componentMap: Record<ParentSafeArrivalViewKey, ComponentType> = {
  report: ReportAbsence,
  history: AbsenceHistory,
};

export default function ParentSafeArrival() {
  const location = useLocation();
  const slug = location.pathname.split("/").pop() ?? "report";
  const ActiveComponent = isParentSafeArrivalViewKey(slug)
    ? componentMap[slug]
    : ReportAbsence;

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
