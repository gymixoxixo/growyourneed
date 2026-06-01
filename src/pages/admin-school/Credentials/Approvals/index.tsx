import {
  AlertCircle,
  CheckCircle,
  Clock,
  ListFilter,
  Loader2,
  ThumbsDown,
  ThumbsUp,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useApprovals,
  useApproveItem,
  useRejectItem,
} from "../../../../hooks/admin-school/useApprovals";
import type { Approval } from "../../../../types";

const STATUS_CONFIG: Record<
  string,
  { icon: LucideIcon; bg: string; text: string; label: string }
> = {
  pending: {
    icon: Clock,
    bg: "bg-amber-50 text-amber-600",
    text: "text-amber-700",
    label: "Pending",
  },
  approved: {
    icon: CheckCircle,
    bg: "bg-emerald-50 text-emerald-600",
    text: "text-emerald-700",
    label: "Approved",
  },
  rejected: {
    icon: XCircle,
    bg: "bg-rose-50 text-rose-600",
    text: "text-rose-700",
    label: "Rejected",
  },
};

export default function Approvals() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("pending");
  const { data: approvals, isLoading, isError } = useApprovals();
  const approveItem = useApproveItem();
  const rejectItem = useRejectItem();
  const [confirmAction, setConfirmAction] = useState<{
    type: "approve" | "reject";
    approval: Approval;
  } | null>(null);

  const counts = useMemo(() => {
    const c = { pending: 0, approved: 0, rejected: 0 };
    approvals?.forEach((a: Approval) => {
      const s = (a.status || "").toLowerCase();
      if (s in c) c[s as keyof typeof c]++;
    });
    return c;
  }, [approvals]);
  const summaryItems = [
    {
      key: "pending",
      label: "Pending",
      value: counts.pending,
      icon: Clock,
      iconClassName: "text-amber-600",
      iconContainerClassName: "bg-amber-50",
      surfaceClassName: "ring-amber-100",
    },
    {
      key: "approved",
      label: "Approved",
      value: counts.approved,
      icon: CheckCircle,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "rejected",
      label: "Rejected",
      value: counts.rejected,
      icon: XCircle,
      iconClassName: "text-rose-600",
      iconContainerClassName: "bg-rose-50",
      surfaceClassName: "ring-rose-100",
    },
  ] as const;

  const filtered = useMemo(() => {
    if (activeTab === "all") return approvals || [];
    return (approvals || []).filter(
      (a: Approval) => (a.status || "").toLowerCase() === activeTab,
    );
  }, [approvals, activeTab]);

  const handleConfirm = () => {
    if (!confirmAction) return;
    const { type, approval } = confirmAction;
    if (type === "approve")
      approveItem.mutate({
        entity_type: approval.type,
        entity_id: approval.entity_id,
      });
    else
      rejectItem.mutate({
        entity_type: approval.type,
        entity_id: approval.entity_id,
      });
    setConfirmAction(null);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <SummaryChipStrip items={summaryItems.map((item) => ({ ...item }))} />

      {/* Inline Pill Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { key: "pending", icon: Clock, label: "Pending" },
          { key: "approved", icon: CheckCircle, label: "Approved" },
          { key: "rejected", icon: XCircle, label: "Rejected" },
          { key: "all", icon: ListFilter, label: "All" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${
              activeTab === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Card */}
      <div className="flex-1 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
        <div className="flex items-center justify-between mb-2 shrink-0">
          <h1 className="text-2xl md:text-3xl font-black text-gray-900">
            {t("approvals.title", "Approvals")}
          </h1>
        </div>
        <p className="text-gray-500 mb-6 text-sm shrink-0">
          {t("approvals.subtitle", "Review and manage approval requests")}
        </p>

        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-20 text-center text-gray-400 italic border-2 border-dashed border-gray-100 rounded-3xl">
              <AlertCircle className="w-10 h-10 mx-auto mb-3 opacity-20" />
              No {activeTab === "all" ? "" : activeTab} approval records found.
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((item: Approval) => {
                const status = (item.status || "pending").toLowerCase();
                const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.pending;
                const Icon = cfg.icon;
                if (isError) return <ErrorState />;

                return (
                  <div
                    key={item.id}
                    className="p-4 border border-gray-100 rounded-2xl hover:border-gray-200 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${cfg.bg}`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-bold text-gray-900">
                              {item.type}
                            </p>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-lg ${cfg.bg}`}
                            >
                              {cfg.label}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5">
                            Entity: {item.entity_id?.slice(0, 8) || "—"} •
                            Requested by:{" "}
                            {item.requested_by?.slice(0, 8) || "—"}
                            {item.reason && (
                              <span> • Reason: {item.reason}</span>
                            )}
                          </p>
                          <p className="text-xs text-gray-400 mt-0.5">
                            {new Date(item.created_at).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      {status === "pending" && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() =>
                              setConfirmAction({
                                type: "approve",
                                approval: item,
                              })
                            }
                            className="flex items-center gap-1 px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-medium hover:bg-emerald-700 transition-colors"
                          >
                            <ThumbsUp className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            onClick={() =>
                              setConfirmAction({
                                type: "reject",
                                approval: item,
                              })
                            }
                            className="flex items-center gap-1 px-3 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-medium hover:bg-rose-700 transition-colors"
                          >
                            <ThumbsDown className="w-3.5 h-3.5" /> Reject
                          </button>
                        </div>
                      )}
                      {status !== "pending" && item.decided_by && (
                        <span className="text-xs text-gray-400 shrink-0">
                          by {item.decided_by.slice(0, 8)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={!!confirmAction}
        title={
          confirmAction?.type === "approve" ? "Approve Item" : "Reject Item"
        }
        message={`Are you sure you want to ${confirmAction?.type} this ${confirmAction?.approval?.type || "item"}?`}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmAction(null)}
      />
    </motion.div>
  );
}
