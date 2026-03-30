import {
  CheckCircle2,
  ClipboardList,
  PlusCircle,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { ComponentType, useState } from "react";
import toast from "react-hot-toast";
import { useLocation } from "react-router-dom";
import {
  AbsenceReport,
  useCancelAbsence,
  useParentAbsences,
  useReportAbsence,
} from "../../../hooks/parent/useParentAbsences";
import { useParentChildren } from "../../../hooks/parent/useParentChildren";

const REASONS: { value: AbsenceReport["reason"]; label: string }[] = [
  { value: "sick", label: "Sick" },
  { value: "family", label: "Family Matter" },
  { value: "appointment", label: "Appointment" },
  { value: "emergency", label: "Emergency" },
  { value: "travel", label: "Travel" },
  { value: "other", label: "Other" },
];

function statusBadge(status: string) {
  const map: Record<string, string> = {
    pending: "bg-amber-100 text-amber-700",
    confirmed: "bg-emerald-100 text-emerald-700",
    rejected: "bg-red-100 text-red-600",
  };
  return map[status] ?? "bg-gray-100 text-gray-500";
}

// ── Report Form ───────────────────────────────────────────────────────────────

function ReportAbsence() {
  const { data: children = [] } = useParentChildren();
  const { mutate: reportAbsence, isPending } = useReportAbsence();

  const [form, setForm] = useState({
    student_id: "",
    absence_date: "",
    reason: "sick" as AbsenceReport["reason"],
    notes: "",
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.student_id || !form.absence_date) {
      toast.error("Please select a child and date");
      return;
    }
    reportAbsence(
      { ...form, notes: form.notes || undefined },
      {
        onSuccess: () => {
          toast.success("Absence reported successfully");
          setForm({
            student_id: "",
            absence_date: "",
            reason: "sick",
            notes: "",
          });
        },
        onError: (err: Error) =>
          toast.error(err.message || "Failed to report absence"),
      },
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-lg mx-auto space-y-5">
        <div className="bg-linear-to-br from-rose-600 to-pink-800 rounded-2xl p-5 text-white relative overflow-hidden">
          <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-10 pointer-events-none">
            <ShieldCheck className="w-36 h-36 absolute -inset-e-4 -top-4" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">Report Absence</h1>
              <p className="text-rose-200 text-xs">
                Notify the school about your child's absence
              </p>
            </div>
          </div>
        </div>
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-4"
        >
          <div className="space-y-1">
            <label className="text-sm font-semibold text-gray-700">Child</label>
            <select
              value={form.student_id}
              onChange={(e) =>
                setForm((f) => ({ ...f, student_id: e.target.value }))
              }
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              required
            >
              <option value="">Select child…</option>
              {children.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-sm font-semibold text-gray-700">
              Date of Absence
            </label>
            <input
              type="date"
              value={form.absence_date}
              onChange={(e) =>
                setForm((f) => ({ ...f, absence_date: e.target.value }))
              }
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              required
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-semibold text-gray-700">
              Reason
            </label>
            <select
              value={form.reason}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  reason: e.target.value as AbsenceReport["reason"],
                }))
              }
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
            >
              {REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-sm font-semibold text-gray-700">
              Notes{" "}
              <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <textarea
              value={form.notes}
              onChange={(e) =>
                setForm((f) => ({ ...f, notes: e.target.value }))
              }
              rows={3}
              maxLength={500}
              placeholder="Any additional information…"
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-emerald-400"
            />
          </div>
          <button
            type="submit"
            disabled={isPending}
            className="w-full flex items-center justify-center gap-2 bg-emerald-500 text-white font-semibold rounded-xl py-2.5 hover:bg-emerald-600 transition disabled:opacity-60 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            {isPending ? "Submitting…" : "Submit Report"}
          </button>
        </form>
      </div>
    </div>
  );
}

// ── History ───────────────────────────────────────────────────────────────────

function AbsenceHistory() {
  const { data: reports = [], isLoading } = useParentAbsences();
  const { mutate: cancel, isPending } = useCancelAbsence();

  if (isLoading) {
    return (
      <div className="p-4 space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 bg-gray-100 rounded-2xl animate-pulse" />
        ))}
      </div>
    );
  }

  if (reports.length === 0) {
    return (
      <div className="p-6 flex flex-col items-center gap-3 mt-10 bg-linear-to-br from-emerald-50 to-white rounded-2xl border border-gray-100 mx-4">
        <div className="w-14 h-14 rounded-2xl bg-emerald-100 flex items-center justify-center">
          <ClipboardList className="w-7 h-7 text-emerald-400" />
        </div>
        <p className="text-sm font-medium text-gray-500">
          No absence reports yet
        </p>
        <p className="text-xs text-gray-400">
          Reports will appear here once submitted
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
            <h1 className="text-lg font-black text-gray-900">My Reports</h1>
            <p className="text-xs text-gray-400">
              {reports.length} absence report{reports.length !== 1 ? "s" : ""}
            </p>
          </div>
        </div>
        <div className="space-y-3">
          {reports.map((r) => (
            <div
              key={r.id}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-start justify-between gap-3"
            >
              <div className="space-y-1 flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-gray-800 text-sm">
                    {r.student_name ?? "Unknown"}
                  </span>
                  <span className="text-xs text-gray-400">
                    {r.absence_date}
                  </span>
                  <span
                    className={`text-xs font-semibold px-2 py-0.5 rounded-full ${statusBadge(r.status)}`}
                  >
                    {r.status}
                  </span>
                </div>
                <p className="text-sm text-gray-600 capitalize">{r.reason}</p>
                {r.notes && (
                  <p className="text-xs text-gray-400 truncate">{r.notes}</p>
                )}
              </div>
              {r.status === "pending" && (
                <button
                  onClick={() =>
                    cancel(r.id, {
                      onSuccess: () => toast.success("Report cancelled"),
                      onError: () => toast.error("Failed to cancel"),
                    })
                  }
                  disabled={isPending}
                  title="Cancel report"
                  className="p-2 rounded-xl text-red-400 hover:bg-red-50 transition disabled:opacity-40"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              {r.status === "confirmed" && (
                <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
              )}
              {r.status === "rejected" && (
                <XCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Router ────────────────────────────────────────────────────────────────────

const componentMap: Record<string, ComponentType> = {
  report: ReportAbsence,
  history: AbsenceHistory,
};

export default function ParentSafeArrival() {
  const location = useLocation();
  const slug = location.pathname.split("/").pop() ?? "report";
  const ActiveComponent = componentMap[slug] ?? ReportAbsence;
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
