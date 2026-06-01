import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Flag,
  Plus,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useAtRiskFlags,
  useAtRiskStats,
  useCreateAtRiskFlag,
  useUpdateAtRiskFlagStatus,
} from "../../../../hooks/admin-school/useAdminAtRisk";

interface AtRiskFlag {
  id: string;
  student_id: string;
  risk_level: "low" | "medium" | "high" | "critical";
  factors_json: string;
  triggered_at: string;
  resolved_at: string | null;
  status: "open" | "resolved" | "dismissed";
  notes: string | null;
  student_name?: string;
  student_number?: string;
}

const LEVEL_STYLE: Record<string, string> = {
  critical: "bg-red-100 text-red-700",
  high: "bg-orange-100 text-orange-700",
  medium: "bg-amber-100 text-amber-700",
  low: "bg-yellow-100 text-yellow-700",
};

const STATUS_STYLE: Record<string, string> = {
  open: "bg-red-50 text-red-600",
  dismissed: "bg-amber-50 text-amber-600",
  resolved: "bg-green-50 text-green-700",
};

function StatusActions({
  flag,
  onUpdate,
}: {
  flag: AtRiskFlag;
  onUpdate: (id: string, status: "open" | "resolved" | "dismissed") => void;
}) {
  if (flag.status === "resolved") return null;
  return (
    <div className="flex gap-1">
      {flag.status === "open" && (
        <button
          onClick={() => onUpdate(flag.id, "dismissed")}
          title="Dismiss"
          className="text-xs px-2 py-1 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 cursor-pointer"
        >
          Dismiss
        </button>
      )}
      <button
        onClick={() => onUpdate(flag.id, "resolved")}
        title="Mark Resolved"
        className="text-xs px-2 py-1 rounded-lg bg-green-50 text-green-700 hover:bg-green-100 cursor-pointer"
      >
        Resolve
      </button>
    </div>
  );
}

export default function AtRisk() {
  const { t } = useTranslation();
  const { data: flags = [], isLoading, isError } = useAtRiskFlags();
  const { data: stats } = useAtRiskStats();
  const createFlag = useCreateAtRiskFlag();
  const updateStatus = useUpdateAtRiskFlagStatus();

  const [showModal, setShowModal] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");

  const [studentId, setStudentId] = useState("");
  const [riskLevel, setRiskLevel] = useState<
    "low" | "medium" | "high" | "critical"
  >("medium");
  const [factors, setFactors] = useState("");
  const [notes, setNotes] = useState("");

  const filtered = statusFilter
    ? (flags as AtRiskFlag[]).filter((f) => f.status === statusFilter)
    : (flags as AtRiskFlag[]);

  const handleCreate = async () => {
    if (!studentId.trim() || !factors.trim()) {
      toast.error(t("at_risk.fill_required", "Fill in all required fields"));
      return;
    }
    try {
      await createFlag.mutateAsync({
        student_id: studentId.trim(),
        risk_level: riskLevel,
        factors: factors
          .trim()
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        notes: notes.trim() || undefined,
      });
      toast.success(t("at_risk.flag_created", "Flag created"));
      setShowModal(false);
      setStudentId("");
      setFactors("");
      setNotes("");
    } catch {
      toast.error(t("at_risk.create_error", "Could not create flag"));
    }
  };

  const handleStatusUpdate = async (
    id: string,
    status: "open" | "resolved" | "dismissed",
  ) => {
    try {
      await updateStatus.mutateAsync({ id, status });
      toast.success(t("at_risk.status_updated", "Status updated"));
    } catch {
      toast.error(t("at_risk.update_error", "Could not update status"));
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col gap-4 p-4 md:p-6"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-indigo-600" />
            <h2 className="font-semibold text-gray-800">
              {t("at_risk.title", "At-Risk Students")}
            </h2>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm focus:outline-none"
          >
            <option value="">{t("at_risk.all_statuses", "All Statuses")}</option>
            <option value="open">{t("at_risk.status_open", "Open")}</option>
            <option value="dismissed">
              {t("at_risk.status_dismissed", "Dismissed")}
            </option>
            <option value="resolved">
              {t("at_risk.status_resolved", "Resolved")}
            </option>
          </select>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t("at_risk.new_flag", "New Flag")}
          </button>
        </div>
        {stats ? (
          <SummaryChipStrip
            items={[
              {
                key: "total",
                label: t("at_risk.total", "Total Flags"),
                value: stats.total,
                icon: Flag,
                surfaceClassName: "border-indigo-100/80",
                iconContainerClassName:
                  "from-indigo-100 via-white to-indigo-50 shadow-[0_10px_24px_-18px_rgba(79,70,229,0.55)]",
                iconClassName: "text-indigo-600",
              },
              {
                key: "open",
                label: t("at_risk.open", "Open"),
                value: stats.open,
                icon: ShieldAlert,
                surfaceClassName: "border-red-100/80",
                iconContainerClassName:
                  "from-red-100 via-white to-red-50 shadow-[0_10px_24px_-18px_rgba(239,68,68,0.5)]",
                iconClassName: "text-red-600",
              },
              {
                key: "dismissed",
                label: t("at_risk.dismissed", "Dismissed"),
                value: stats.dismissed,
                icon: ShieldOff,
                surfaceClassName: "border-amber-100/80",
                iconContainerClassName:
                  "from-amber-100 via-white to-amber-50 shadow-[0_10px_24px_-18px_rgba(245,158,11,0.55)]",
                iconClassName: "text-amber-600",
              },
              {
                key: "resolved",
                label: t("at_risk.resolved", "Resolved"),
                value: stats.resolved,
                icon: ShieldCheck,
                surfaceClassName: "border-emerald-100/80",
                iconContainerClassName:
                  "from-emerald-100 via-white to-emerald-50 shadow-[0_10px_24px_-18px_rgba(16,185,129,0.55)]",
                iconClassName: "text-emerald-600",
              },
            ]}
          />
        ) : null}
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex justify-center py-24">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : isError ? (
        <div className="text-center py-16 text-red-500">
          {t("errors.load_failed", "Failed to load data")}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center py-20 text-gray-400 gap-2">
          <CheckCircle2 className="w-10 h-10 text-gray-200" />
          <p className="text-sm">
            {t("at_risk.no_flags", "No at-risk flags found")}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-x-auto shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {[
                  t("at_risk.student", "Student"),
                  t("at_risk.risk_level", "Risk Level"),
                  t("at_risk.factors", "Risk Factors"),
                  t("at_risk.status", "Status"),
                  t("at_risk.date", "Date"),
                  t("at_risk.actions", "Actions"),
                ].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 text-start text-xs font-medium text-gray-500 uppercase"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map((flag) => (
                <tr
                  key={flag.id}
                  className="hover:bg-gray-50 transition-colors"
                >
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-800">
                      {flag.student_name || flag.student_id}
                    </p>
                    {flag.student_number && (
                      <p className="text-xs text-gray-400">
                        {flag.student_number}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${LEVEL_STYLE[flag.risk_level] ?? ""}`}
                    >
                      {flag.risk_level}
                    </span>
                  </td>
                  <td className="px-4 py-3 max-w-xs">
                    <p className="text-gray-700 truncate">
                      {(() => {
                        try {
                          const f = JSON.parse(flag.factors_json) as string[];
                          return f.join(", ") || "—";
                        } catch {
                          return flag.factors_json || "—";
                        }
                      })()}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_STYLE[flag.status] ?? ""}`}
                    >
                      {flag.status
                        .replace("_", " ")
                        .replace(/\b\w/g, (c) => c.toUpperCase())}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                    {new Date(flag.triggered_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <StatusActions flag={flag} onUpdate={handleStatusUpdate} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-semibold text-gray-800">
                {t("at_risk.flag_student", "Flag At-Risk Student")}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("at_risk.student_id", "Student ID")} *
                </label>
                <input
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  placeholder={t(
                    "at_risk.student_id_placeholder",
                    "Enter student ID",
                  )}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("at_risk.risk_level", "Risk Level")} *
                </label>
                <select
                  value={riskLevel}
                  onChange={(e) =>
                    setRiskLevel(e.target.value as typeof riskLevel)
                  }
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                >
                  {(["low", "medium", "high", "critical"] as const).map((l) => (
                    <option key={l} value={l}>
                      {l.charAt(0).toUpperCase() + l.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("at_risk.factors", "Risk Factors")} *
                </label>
                <textarea
                  value={factors}
                  onChange={(e) => setFactors(e.target.value)}
                  rows={3}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 resize-none"
                  placeholder={t(
                    "at_risk.factors_placeholder",
                    "Describe risk factors (comma-separated)",
                  )}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("at_risk.notes", "Notes")}
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 resize-none"
                  placeholder={t(
                    "at_risk.notes_placeholder",
                    "Additional notes",
                  )}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5">
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                onClick={handleCreate}
                disabled={createFlag.isPending}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                {createFlag.isPending ? (
                  <Clock className="w-4 h-4 animate-spin" />
                ) : (
                  t("at_risk.create_flag", "Create Flag")
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
