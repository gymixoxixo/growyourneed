import {
  AlertCircle,
  CalendarDays,
  CheckCircle,
  Clock,
  GraduationCap,
  ListFilter,
  Loader2,
  type LucideIcon,
  ThumbsDown,
  ThumbsUp,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { AdminApprovalStatus } from "../../../../../shared/admin-approvals";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  type Approval,
  useApprovals,
  useApproveItem,
  useRejectItem,
} from "../../../../hooks/admin-school/useApprovals";

type ApprovalTab = AdminApprovalStatus | "all";
type ApprovalDecision = "approve" | "reject";

interface ConfirmAction {
  type: ApprovalDecision;
  approval: Approval;
}

interface ApprovalCounts {
  pending: number;
  approved: number;
  rejected: number;
}

interface DecisionOptions {
  confirmAction: ConfirmAction | null;
  approveItem: ReturnType<typeof useApproveItem>;
  rejectItem: ReturnType<typeof useRejectItem>;
  clearConfirmAction: () => void;
}

const STATUS_CONFIG: Record<
  AdminApprovalStatus,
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

const TABS: ReadonlyArray<{
  key: ApprovalTab;
  icon: LucideIcon;
  label: string;
}> = [
  { key: "pending", icon: Clock, label: "Pending" },
  { key: "approved", icon: CheckCircle, label: "Approved" },
  { key: "rejected", icon: XCircle, label: "Rejected" },
  { key: "all", icon: ListFilter, label: "All" },
];

function approvalTitle(item: Approval): string {
  if (item.type === "leave") {
    return `${item.leave_type.charAt(0).toUpperCase()}${item.leave_type.slice(1)} leave request`;
  }
  return `Application for ${item.student_name}`;
}

function approvalSubtitle(item: Approval): string {
  if (item.type === "leave") {
    return `${item.start_date} to ${item.end_date}`;
  }

  const grade = item.grade_applying_for ? `Grade: ${item.grade_applying_for}` : "Grade not set";
  return `${grade} - Parent: ${item.parent_name}`;
}

function requestedByLabel(item: Approval): string {
  if (item.requested_by_name) return item.requested_by_name;
  return item.requested_by;
}

function countApprovals(approvals: Approval[]): ApprovalCounts {
  const counts: ApprovalCounts = { pending: 0, approved: 0, rejected: 0 };
  for (const approval of approvals) {
    counts[approval.status] += 1;
  }
  return counts;
}

function buildSummaryItems(counts: ApprovalCounts) {
  return [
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
  ];
}

function handleApprovalDecision({
  confirmAction,
  approveItem,
  rejectItem,
  clearConfirmAction,
}: DecisionOptions) {
  if (!confirmAction) return;
  const { type, approval } = confirmAction;
  const mutation = type === "approve" ? approveItem : rejectItem;

  mutation.mutate(
    {
      type: approval.type,
      id: approval.entity_id,
      decision: type === "approve" ? "approved" : "rejected",
    },
    { onSuccess: clearConfirmAction },
  );
}

function confirmTitle(confirmAction: ConfirmAction | null) {
  return confirmAction?.type === "approve" ? "Approve Item" : "Reject Item";
}

function confirmLabel(confirmAction: ConfirmAction | null) {
  return confirmAction?.type === "approve" ? "Approve" : "Reject";
}

function confirmMessage(confirmAction: ConfirmAction | null) {
  const action = confirmAction?.type ?? "process";
  const target = confirmAction?.approval.type ?? "item";
  return `Are you sure you want to ${action} this ${target}?`;
}

function useApprovalsPageModel() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<ApprovalTab>("pending");
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const filters = useMemo(
    () => ({ status: activeTab === "all" ? undefined : activeTab }),
    [activeTab],
  );
  const summaryQuery = useApprovals();
  const listQuery = useApprovals(filters);
  const approveItem = useApproveItem();
  const rejectItem = useRejectItem();
  const approvals = summaryQuery.data ?? [];
  const filtered = listQuery.data ?? [];
  const counts = useMemo(() => countApprovals(approvals), [approvals]);
  const summaryItems = useMemo(() => buildSummaryItems(counts), [counts]);
  const clearConfirmAction = () => setConfirmAction(null);
  const handleConfirm = () =>
    handleApprovalDecision({ confirmAction, approveItem, rejectItem, clearConfirmAction });

  return {
    activeTab,
    confirmAction,
    filtered,
    handleConfirm,
    isError: summaryQuery.isError || listQuery.isError,
    isLoading: summaryQuery.isLoading || listQuery.isLoading,
    isSaving: approveItem.isPending || rejectItem.isPending,
    setActiveTab,
    setConfirmAction,
    summaryItems,
    t,
  };
}

type ApprovalsPageModel = ReturnType<typeof useApprovalsPageModel>;

export default function Approvals() {
  const model = useApprovalsPageModel();
  if (model.isError) return <ErrorState />;
  return <ApprovalsLayout model={model} />;
}

function ApprovalsLayout({ model }: { model: ApprovalsPageModel }) {
  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="flex min-h-0 flex-1 flex-col gap-4 px-1 sm:px-2 md:gap-6 md:px-4"
      initial={{ opacity: 0, y: 24 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
    >
      <SummaryChipStrip items={model.summaryItems} />
      <ApprovalTabs model={model} />
      <ApprovalContent model={model} />
      <ApprovalConfirmModal model={model} />
    </motion.div>
  );
}

function ApprovalTabs({ model }: { model: ApprovalsPageModel }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {TABS.map((tab) => (
        <button
          type="button"
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-medium text-sm transition-all ${
            model.activeTab === tab.key
              ? "bg-indigo-600 text-white shadow-indigo-500/25 shadow-md"
              : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
          }`}
          key={tab.key}
          onClick={() => model.setActiveTab(tab.key)}
        >
          <tab.icon className="h-4 w-4" />
          {tab.label}
        </button>
      ))}
    </div>
  );
}

function ApprovalContent({ model }: { model: ApprovalsPageModel }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
      <div className="mb-2 flex shrink-0 items-center justify-between">
        <h1 className="font-black text-2xl text-gray-900 md:text-3xl">
          {model.t("approvals.title", "Approvals")}
        </h1>
      </div>
      <p className="mb-6 shrink-0 text-gray-500 text-sm">
        {model.t("approvals.subtitle", "Review and manage approval requests")}
      </p>
      <ApprovalListState model={model} />
    </div>
  );
}

function ApprovalListState({ model }: { model: ApprovalsPageModel }) {
  if (model.isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (model.filtered.length === 0) {
    return (
      <div className="rounded-3xl border-2 border-gray-100 border-dashed py-20 text-center text-gray-400">
        <AlertCircle className="mx-auto mb-3 h-10 w-10 opacity-20" />
        {model.t("approvals.empty", "No approval records found for this filter.")}
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="space-y-3">
        {model.filtered.map((item) => (
          <ApprovalCard item={item} key={item.id} onDecision={model.setConfirmAction} />
        ))}
      </div>
    </div>
  );
}

function ApprovalCard({
  item,
  onDecision,
}: {
  item: Approval;
  onDecision: (action: ConfirmAction) => void;
}) {
  const cfg = STATUS_CONFIG[item.status];
  const Icon = item.type === "leave" ? CalendarDays : GraduationCap;

  return (
    <div className="rounded-2xl border border-gray-100 p-4 transition-colors hover:border-gray-200">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <ApprovalSummary config={cfg} icon={Icon} item={item} />
        <ApprovalStatusActions config={cfg} item={item} onDecision={onDecision} />
      </div>
    </div>
  );
}

function ApprovalSummary({
  config,
  icon: Icon,
  item,
}: {
  config: (typeof STATUS_CONFIG)[AdminApprovalStatus];
  icon: LucideIcon;
  item: Approval;
}) {
  return (
    <div className="flex min-w-0 items-start gap-4">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${config.bg}`}
      >
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-bold text-gray-900 text-sm">{approvalTitle(item)}</p>
          <span className={`rounded-lg px-2 py-0.5 font-bold text-[10px] ${config.bg}`}>
            {config.label}
          </span>
        </div>
        <p className="mt-1 text-gray-500 text-xs">{approvalSubtitle(item)}</p>
        <p className="mt-0.5 text-gray-500 text-xs">Requested by {requestedByLabel(item)}</p>
        {item.reason && <p className="mt-0.5 text-gray-400 text-xs">{item.reason}</p>}
        <p className="mt-0.5 text-gray-400 text-xs">{new Date(item.created_at).toLocaleString()}</p>
      </div>
    </div>
  );
}

function ApprovalStatusActions({
  config,
  item,
  onDecision,
}: {
  config: (typeof STATUS_CONFIG)[AdminApprovalStatus];
  item: Approval;
  onDecision: (action: ConfirmAction) => void;
}) {
  if (item.status !== "pending") {
    return <span className={`font-semibold text-xs ${config.text}`}>{config.label}</span>;
  }

  return (
    <div className="flex shrink-0 items-center gap-2">
      <button
        type="button"
        className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-medium text-white text-xs transition-colors hover:bg-emerald-700"
        onClick={() => onDecision({ type: "approve", approval: item })}
      >
        <ThumbsUp className="h-3.5 w-3.5" /> Approve
      </button>
      <button
        type="button"
        className="flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 font-medium text-white text-xs transition-colors hover:bg-rose-700"
        onClick={() => onDecision({ type: "reject", approval: item })}
      >
        <ThumbsDown className="h-3.5 w-3.5" /> Reject
      </button>
    </div>
  );
}

function ApprovalConfirmModal({ model }: { model: ApprovalsPageModel }) {
  return (
    <ConfirmModal
      confirmLabel={confirmLabel(model.confirmAction)}
      isOpen={Boolean(model.confirmAction)}
      loading={model.isSaving}
      message={confirmMessage(model.confirmAction)}
      title={confirmTitle(model.confirmAction)}
      variant={model.confirmAction?.type === "approve" ? "info" : "danger"}
      onCancel={() => model.setConfirmAction(null)}
      onConfirm={model.handleConfirm}
    />
  );
}
