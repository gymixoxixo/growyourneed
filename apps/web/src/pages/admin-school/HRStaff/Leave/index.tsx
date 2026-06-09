import {
  AlertTriangle,
  Calendar,
  CheckCircle,
  Clock,
  Loader2,
  type LucideIcon,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import {
  type Dispatch,
  type FormEvent,
  type ReactNode,
  type RefObject,
  type SetStateAction,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminLeaveCreatePayload,
  type AdminLeaveDecisionStatus,
  type AdminLeaveStatus,
  type AdminLeaveType,
  adminLeaveStatuses,
  adminLeaveTypes,
} from "../../../../../shared/admin-leave";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { type SummaryChipItem, SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  type LeaveRequest,
  useDeleteLeave,
  useLeaveRequests,
  useRequestLeave,
  useUpdateLeave,
  useUpdateLeaveStatus,
} from "../../../../hooks/admin-school/useStaff";

interface LeaveFormState {
  formType: AdminLeaveType;
  formStart: string;
  formEnd: string;
  formReason: string;
}

interface LeaveStats {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
}

interface LeaveController {
  search: string;
  setSearch: (value: string) => void;
  filterStatus: AdminLeaveStatus | "";
  setFilterStatus: (status: AdminLeaveStatus | "") => void;
  filtered: LeaveRequest[];
  stats: LeaveStats;
  statusFilters: Array<{ key: AdminLeaveStatus | ""; label: string }>;
  isLoading: boolean;
  allRequests: LeaveRequest[] | undefined;
  allRequestsLoading: boolean;
  hasError: boolean;
  retryLeaveRequests: () => void;
  showCreate: boolean;
  setShowCreate: (value: boolean) => void;
  editTarget: LeaveRequest | null;
  setEditTarget: (request: LeaveRequest | null) => void;
  form: LeaveFormState;
  setFormField: SetLeaveFormField;
  fieldIds: LeaveFieldIds;
  firstInputRef: RefObject<HTMLSelectElement>;
  formOpen: boolean;
  closeForm: () => void;
  submitForm: (event: FormEvent) => void;
  isSaving: boolean;
  updateStatusLoading: boolean;
  updateStatus: (id: string, status: AdminLeaveDecisionStatus) => void;
  deleteTarget: string | null;
  setDeleteTarget: (id: string | null) => void;
  deleteLoading: boolean;
  confirmDelete: () => void;
}

interface LeaveFieldIds {
  type: string;
  start: string;
  end: string;
  reason: string;
}

interface LeaveSummaryChipOptions {
  key: string;
  label: string;
  value: number;
  icon: LucideIcon;
  color: keyof typeof SUMMARY_COLORS;
}

type SetLeaveFormField = <K extends keyof LeaveFormState>(
  field: K,
  value: LeaveFormState[K],
) => void;

type LeavePayloadResult =
  | { status: "success"; payload: AdminLeaveCreatePayload }
  | { status: "error"; message: string };

const STATUS_STYLES: Record<AdminLeaveStatus, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-rose-50 text-rose-700 border-rose-200",
};

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function isAdminLeaveType(value: string): value is AdminLeaveType {
  return adminLeaveTypes.some((type) => type === value);
}

export default function Leave() {
  const controller = useLeaveController();
  const { t } = useTranslation();

  if (controller.hasError) {
    return (
      <ErrorState
        message={t("hr.leave_load_failed", "Failed to load leave requests.")}
        onRetry={controller.retryLeaveRequests}
      />
    );
  }

  return <LeaveView controller={controller} />;
}

function useLeaveController(): LeaveController {
  const { t } = useTranslation();
  const data = useLeaveData();
  const formState = useLeaveFormState();
  const fieldIds = useLeaveFieldIds();
  const statusFilters = useLeaveStatusFilters();
  const stats = useLeaveStats(data.allRequests);
  const isSaving = data.requestLeave.isPending || data.updateLeave.isPending;
  const dataWithTranslations = { ...data, t };

  return {
    ...data,
    ...formState,
    fieldIds,
    statusFilters,
    stats,
    formOpen: formState.showCreate || formState.editTarget !== null,
    isSaving,
    updateStatusLoading: data.updateStatus.isPending,
    updateStatus: (id, status) => updateLeaveStatus(id, status, dataWithTranslations),
    submitForm: (event) => submitLeaveForm(event, dataWithTranslations, formState, isSaving),
    confirmDelete: () => confirmDeleteLeave(dataWithTranslations),
  };
}

function useLeaveData() {
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<AdminLeaveStatus | "">("");
  const leaveFilters = useMemo(
    () => ({
      status: filterStatus || undefined,
      search: search.trim() || undefined,
    }),
    [filterStatus, search],
  );
  const { data: requests, isLoading, isError, refetch } = useLeaveRequests(leaveFilters);
  const {
    data: allRequests,
    isLoading: allRequestsLoading,
    isError: allRequestsError,
    refetch: refetchAllRequests,
  } = useLeaveRequests();
  const requestLeave = useRequestLeave();
  const updateLeave = useUpdateLeave();
  const updateStatus = useUpdateLeaveStatus();
  const deleteLeave = useDeleteLeave();
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  return {
    search,
    setSearch,
    filterStatus,
    setFilterStatus,
    filtered: requests ?? [],
    isLoading,
    allRequests,
    allRequestsLoading,
    hasError: isError || allRequestsError,
    retryLeaveRequests: () => {
      refetch();
      refetchAllRequests();
    },
    requestLeave,
    updateLeave,
    updateStatus,
    deleteLeave,
    deleteTarget,
    setDeleteTarget,
    deleteLoading: deleteLeave.isPending,
  };
}

function useLeaveFormState() {
  const [showCreate, setShowCreate] = useState(false);
  const [editTarget, setEditTarget] = useState<LeaveRequest | null>(null);
  const [form, setForm] = useState<LeaveFormState>(emptyLeaveForm);
  const firstInputRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (showCreate) {
      setForm(emptyLeaveForm());
      firstInputRef.current?.focus();
    }
  }, [showCreate]);

  useEffect(() => {
    if (editTarget) {
      setForm(formFromLeaveRequest(editTarget));
      firstInputRef.current?.focus();
    }
  }, [editTarget]);

  const closeForm = () => {
    setShowCreate(false);
    setEditTarget(null);
  };

  return {
    showCreate,
    setShowCreate,
    editTarget,
    setEditTarget,
    form,
    setFormField: fieldSetter(setForm),
    firstInputRef,
    closeForm,
  };
}

function useLeaveFieldIds(): LeaveFieldIds {
  const uid = useId();

  return {
    type: `${uid}-type`,
    start: `${uid}-start`,
    end: `${uid}-end`,
    reason: `${uid}-reason`,
  };
}

function emptyLeaveForm(): LeaveFormState {
  return {
    formType: "sick",
    formStart: "",
    formEnd: "",
    formReason: "",
  };
}

function formFromLeaveRequest(request: LeaveRequest): LeaveFormState {
  return {
    formType: request.type,
    formStart: request.start_date.slice(0, 10),
    formEnd: request.end_date.slice(0, 10),
    formReason: request.reason ?? "",
  };
}

function fieldSetter(setForm: Dispatch<SetStateAction<LeaveFormState>>): SetLeaveFormField {
  return (field, value) => setForm((current) => ({ ...current, [field]: value }));
}

function useLeaveStats(allRequests: LeaveRequest[] | undefined): LeaveStats {
  return useMemo(() => {
    const source = allRequests ?? [];
    return {
      total: source.length,
      pending: source.filter((request) => request.status === "pending").length,
      approved: source.filter((request) => request.status === "approved").length,
      rejected: source.filter((request) => request.status === "rejected").length,
    };
  }, [allRequests]);
}

function useLeaveStatusFilters(): Array<{ key: AdminLeaveStatus | ""; label: string }> {
  const { t } = useTranslation();

  return useMemo(
    () => [
      { key: "", label: t("common.all", "All") },
      ...adminLeaveStatuses.map((status) => ({
        key: status,
        label: t(`hr.leave_status.${status}`, titleCase(status)),
      })),
    ],
    [t],
  );
}

function LeaveView({ controller }: { controller: LeaveController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-3 md:gap-4"
    >
      <LeaveSummary stats={controller.stats} />
      <LeaveContent controller={controller} />
      <LeaveFormModal controller={controller} />
      <LeaveDeleteModal controller={controller} />
    </motion.div>
  );
}

function LeaveSummary({ stats }: { stats: LeaveStats }) {
  const summaryItems = useLeaveSummaryItems(stats);

  return <SummaryChipStrip items={summaryItems} />;
}

function useLeaveSummaryItems(stats: LeaveStats): SummaryChipItem[] {
  const { t } = useTranslation();

  return [
    summaryChip({
      key: "requests",
      label: t("hr.leave_requests", "Requests"),
      value: stats.total,
      icon: Shield,
      color: "indigo",
    }),
    summaryChip({
      key: "pending",
      label: t("hr.leave_status.pending", "Pending"),
      value: stats.pending,
      icon: AlertTriangle,
      color: "amber",
    }),
    summaryChip({
      key: "approved",
      label: t("hr.leave_status.approved", "Approved"),
      value: stats.approved,
      icon: CheckCircle,
      color: "emerald",
    }),
    summaryChip({
      key: "rejected",
      label: t("hr.leave_status.rejected", "Rejected"),
      value: stats.rejected,
      icon: XCircle,
      color: "rose",
    }),
  ];
}

function summaryChip(options: LeaveSummaryChipOptions): SummaryChipItem {
  const colors = SUMMARY_COLORS[options.color];

  return {
    key: options.key,
    label: options.label,
    value: options.value,
    icon: options.icon,
    iconClassName: colors.icon,
    iconContainerClassName: colors.iconContainer,
    surfaceClassName: colors.surface,
  };
}

const SUMMARY_COLORS = {
  indigo: {
    icon: "text-indigo-600",
    iconContainer: "bg-indigo-50",
    surface: "ring-indigo-100",
  },
  amber: {
    icon: "text-amber-600",
    iconContainer: "bg-amber-50",
    surface: "ring-amber-100",
  },
  emerald: {
    icon: "text-emerald-600",
    iconContainer: "bg-emerald-50",
    surface: "ring-emerald-100",
  },
  rose: {
    icon: "text-rose-600",
    iconContainer: "bg-rose-50",
    surface: "ring-rose-100",
  },
} as const;

function LeaveContent({ controller }: { controller: LeaveController }) {
  return (
    <div className="flex-1 bg-white rounded-2xl border border-gray-100/80 p-4 md:p-6 xl:p-8 shadow-sm flex flex-col min-h-0 overflow-hidden">
      <LeaveHeader controller={controller} />
      <LeaveStatusFilters controller={controller} />
      <LeaveSearch controller={controller} />
      <LeaveList controller={controller} />
    </div>
  );
}

function LeaveHeader({ controller }: { controller: LeaveController }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 shrink-0">
      <div>
        <h1 className="text-xl font-black text-gray-900">{t("hr.leave_mgmt")}</h1>
        <p className="text-sm text-gray-500 mt-0.5">{t("hr.manage_leave")}</p>
      </div>
      <button
        type="button"
        onClick={() => controller.setShowCreate(true)}
        className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 transition-all flex items-center gap-2 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5"
      >
        <Plus className="w-4 h-4" />
        {t("hr.request_leave", "Request Leave")}
      </button>
    </div>
  );
}

function LeaveStatusFilters({ controller }: { controller: LeaveController }) {
  return (
    <div className="flex gap-1.5 mb-4 shrink-0 flex-wrap">
      {controller.statusFilters.map((filter) => (
        <button
          type="button"
          key={filter.key}
          onClick={() => controller.setFilterStatus(filter.key)}
          className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
            controller.filterStatus === filter.key
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          }`}
        >
          {filter.label}
        </button>
      ))}
    </div>
  );
}

function LeaveSearch({ controller }: { controller: LeaveController }) {
  const { t } = useTranslation();

  return (
    <div className="relative mb-4 shrink-0">
      <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
      <input
        type="text"
        value={controller.search}
        onChange={(event) => controller.setSearch(event.target.value)}
        placeholder={t("hr.leave_search_placeholder", "Search by type, reason, or user...")}
        className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
      />
    </div>
  );
}

function LeaveList({ controller }: { controller: LeaveController }) {
  const loading =
    controller.isLoading || (controller.allRequestsLoading && !controller.allRequests);

  if (loading) return <LeaveLoading />;
  if (controller.filtered.length === 0) return <LeaveEmptyState />;

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="space-y-4">
        {controller.filtered.map((req) => (
          <LeaveCard key={req.id} req={req} controller={controller} />
        ))}
      </div>
    </div>
  );
}

function LeaveLoading() {
  return (
    <div className="flex justify-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
    </div>
  );
}

function LeaveEmptyState() {
  const { t } = useTranslation();

  return (
    <div className="py-20 text-center text-gray-400 italic border border-dashed rounded-3xl">
      <Calendar className="w-12 h-12 mx-auto mb-4 opacity-20" />
      <p>{t("hr.no_leave")}</p>
    </div>
  );
}

function LeaveCard({ req, controller }: { req: LeaveRequest; controller: LeaveController }) {
  return (
    <div className="p-5 border border-gray-100 rounded-2xl bg-gray-50/20 hover:border-indigo-200 transition-colors">
      <LeaveCardHeader req={req} />
      <LeaveDates req={req} />
      <LeaveReason req={req} />
      <LeaveCardActions req={req} controller={controller} />
    </div>
  );
}

function LeaveCardHeader({ req }: { req: LeaveRequest }) {
  const { t } = useTranslation();

  return (
    <div className="flex justify-between items-start mb-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-indigo-600 shadow-sm">
          <Calendar className="w-5 h-5" />
        </div>
        <div>
          <h4 className="font-bold text-gray-900 uppercase text-xs tracking-widest">
            {t(`hr.leave_type.${req.type}`, titleCase(req.type))} {t("subnav.leave")}
          </h4>
          <p className="text-sm text-gray-600 font-medium">
            {req.user_name ?? `${t("finance.user_id")}: ${req.user_id.slice(0, 8)}`}
          </p>
        </div>
      </div>
      <LeaveStatusBadge status={req.status} />
    </div>
  );
}

function LeaveStatusBadge({ status }: { status: AdminLeaveStatus }) {
  const { t } = useTranslation();
  const Icon = leaveStatusIcon(status);

  return (
    <span
      className={`px-2.5 py-1 text-[10px] font-bold uppercase rounded-full border flex items-center gap-1 ${STATUS_STYLES[status]}`}
    >
      <Icon className="w-3 h-3" />
      {t(`hr.leave_status.${status}`, titleCase(status))}
    </span>
  );
}

function leaveStatusIcon(status: AdminLeaveStatus): LucideIcon {
  if (status === "approved") return CheckCircle;
  if (status === "rejected") return XCircle;
  return AlertTriangle;
}

function LeaveDates({ req }: { req: LeaveRequest }) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center gap-6 text-sm text-gray-500 mb-4">
      <div className="flex items-center gap-2">
        <Clock className="w-4 h-4" />
        {req.start_date} {t("common.to", "to")} {req.end_date}
      </div>
    </div>
  );
}

function LeaveReason({ req }: { req: LeaveRequest }) {
  if (!req.reason) return null;

  return (
    <p className="text-sm text-gray-700 italic border-s-4 border-gray-200 ps-4 bg-gray-100/50 py-2 rounded-e-xl mb-4">
      "{req.reason}"
    </p>
  );
}

function LeaveCardActions({ req, controller }: { req: LeaveRequest; controller: LeaveController }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-gray-100">
      {req.status === "pending" && <LeaveDecisionActions req={req} controller={controller} />}
      <div className="flex-1 min-w-4" />
      <button
        type="button"
        onClick={() => controller.setEditTarget(req)}
        disabled={controller.isSaving}
        className="flex items-center gap-1.5 px-3 py-1.5 text-gray-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
      >
        <Pencil className="w-3.5 h-3.5" />
        {t("common.edit", "Edit")}
      </button>
      <button
        type="button"
        onClick={() => controller.setDeleteTarget(req.id)}
        disabled={controller.deleteLoading}
        className="flex items-center gap-1.5 px-3 py-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
      >
        <Trash2 className="w-3.5 h-3.5" />
        {t("common.delete", "Delete")}
      </button>
    </div>
  );
}

function LeaveDecisionActions({
  req,
  controller,
}: {
  req: LeaveRequest;
  controller: LeaveController;
}) {
  const { t } = useTranslation();

  return (
    <>
      <button
        type="button"
        onClick={() => controller.updateStatus(req.id, "approved")}
        disabled={controller.updateStatusLoading}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg text-xs font-medium hover:bg-emerald-100 transition-colors border border-emerald-200"
      >
        <CheckCircle className="w-3.5 h-3.5" />
        {t("common.approve", "Approve")}
      </button>
      <button
        type="button"
        onClick={() => controller.updateStatus(req.id, "rejected")}
        disabled={controller.updateStatusLoading}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 text-rose-700 rounded-lg text-xs font-medium hover:bg-rose-100 transition-colors border border-rose-200"
      >
        <XCircle className="w-3.5 h-3.5" />
        {t("common.reject", "Reject")}
      </button>
    </>
  );
}

function LeaveFormModal({ controller }: { controller: LeaveController }) {
  const { t } = useTranslation();

  if (!controller.formOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label={t("common.close", "Close")}
        onClick={controller.closeForm}
        className="absolute inset-0 h-full w-full cursor-default bg-black/50 backdrop-blur-sm"
      />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <LeaveModalHeader controller={controller} />
        <LeaveModalForm controller={controller} />
      </div>
    </div>
  );
}

function LeaveModalHeader({ controller }: { controller: LeaveController }) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center justify-between p-6 border-b border-gray-100">
      <h2 className="text-lg font-bold text-gray-900">
        {controller.editTarget
          ? t("hr.edit_leave_request", "Edit Leave Request")
          : t("hr.request_leave", "Request Leave")}
      </h2>
      <button
        type="button"
        onClick={controller.closeForm}
        className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
        aria-label={t("common.close", "Close")}
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}

function LeaveModalForm({ controller }: { controller: LeaveController }) {
  return (
    <form onSubmit={controller.submitForm} className="p-6 space-y-4">
      <LeaveTypeField controller={controller} />
      <LeaveDateFields controller={controller} />
      <LeaveReasonField controller={controller} />
      <LeaveFormActions controller={controller} />
    </form>
  );
}

function LeaveTypeField({ controller }: { controller: LeaveController }) {
  const { t } = useTranslation();

  return (
    <FormField id={controller.fieldIds.type} label={t("hr.leave_type_label", "Leave Type")}>
      <select
        id={controller.fieldIds.type}
        ref={controller.firstInputRef}
        value={controller.form.formType}
        onChange={(event) => {
          if (isAdminLeaveType(event.target.value)) {
            controller.setFormField("formType", event.target.value);
          }
        }}
        className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
      >
        {adminLeaveTypes.map((leaveType) => (
          <option key={leaveType} value={leaveType}>
            {t(`hr.leave_type.${leaveType}`, titleCase(leaveType))}
          </option>
        ))}
      </select>
    </FormField>
  );
}

function LeaveDateFields({ controller }: { controller: LeaveController }) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-2 gap-3">
      <FormField id={controller.fieldIds.start} label={t("hr.start_date", "Start Date")}>
        <input
          id={controller.fieldIds.start}
          type="date"
          required
          value={controller.form.formStart}
          onChange={(event) => controller.setFormField("formStart", event.target.value)}
          className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
        />
      </FormField>
      <FormField id={controller.fieldIds.end} label={t("hr.end_date", "End Date")}>
        <input
          id={controller.fieldIds.end}
          type="date"
          required
          value={controller.form.formEnd}
          onChange={(event) => controller.setFormField("formEnd", event.target.value)}
          className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
        />
      </FormField>
    </div>
  );
}

function LeaveReasonField({ controller }: { controller: LeaveController }) {
  const { t } = useTranslation();

  return (
    <FormField id={controller.fieldIds.reason} label={t("hr.reason", "Reason")}>
      <textarea
        id={controller.fieldIds.reason}
        value={controller.form.formReason}
        onChange={(event) => controller.setFormField("formReason", event.target.value)}
        rows={3}
        placeholder={t("hr.leave_reason_placeholder", "Optional reason for leave...")}
        className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none"
      />
    </FormField>
  );
}

function FormField({ id, label, children }: { id: string; label: ReactNode; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1.5">
        {label}
      </label>
      {children}
    </div>
  );
}

function LeaveFormActions({ controller }: { controller: LeaveController }) {
  const { t } = useTranslation();

  return (
    <div className="flex justify-end gap-2 pt-2">
      <button
        type="button"
        onClick={controller.closeForm}
        className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
      >
        {t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={controller.isSaving}
        className="px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50"
      >
        {controller.isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
        {controller.editTarget
          ? t("common.save", "Save")
          : t("hr.submit_request", "Submit Request")}
      </button>
    </div>
  );
}

function LeaveDeleteModal({ controller }: { controller: LeaveController }) {
  const { t } = useTranslation();

  return (
    <ConfirmModal
      isOpen={Boolean(controller.deleteTarget)}
      title={t("hr.delete_leave_request", "Delete Leave Request")}
      message={t(
        "hr.delete_leave_message",
        "Are you sure you want to delete this leave request? This action cannot be undone.",
      )}
      confirmLabel={t("common.delete", "Delete")}
      variant="danger"
      loading={controller.deleteLoading}
      onConfirm={controller.confirmDelete}
      onCancel={() => controller.setDeleteTarget(null)}
    />
  );
}

type LeaveDataState = ReturnType<typeof useLeaveData> & {
  t: ReturnType<typeof useTranslation>["t"];
};

type LeaveFormController = ReturnType<typeof useLeaveFormState>;

function submitLeaveForm(
  event: FormEvent,
  data: LeaveDataState,
  formState: LeaveFormController,
  isSaving: boolean,
) {
  event.preventDefault();
  if (isSaving) return;

  const result = buildLeavePayload(data, formState);
  if (result.status === "error") {
    toast.error(result.message);
    return;
  }

  if (formState.editTarget) {
    updateLeaveRequest(result.payload, data, formState);
    return;
  }

  createLeaveRequest(result.payload, data, formState);
}

function buildLeavePayload(
  data: LeaveDataState,
  formState: LeaveFormController,
): LeavePayloadResult {
  const { formType, formStart, formEnd, formReason } = formState.form;

  if (!(formStart && formEnd)) {
    return {
      status: "error",
      message: data.t("hr.leave_dates_required", "Start and end dates are required"),
    };
  }
  if (formEnd < formStart) {
    return {
      status: "error",
      message: data.t("hr.leave_end_after_start", "End date must be on or after start date"),
    };
  }

  return {
    status: "success",
    payload: {
      type: formType,
      start_date: formStart,
      end_date: formEnd,
      reason: formReason || undefined,
    },
  };
}

function updateLeaveRequest(
  payload: AdminLeaveCreatePayload,
  data: LeaveDataState,
  formState: LeaveFormController,
) {
  if (!formState.editTarget) return;

  data.updateLeave.mutate(
    { id: formState.editTarget.id, ...payload },
    {
      onSuccess: () => {
        formState.closeForm();
        toast.success(data.t("hr.leave_updated", "Leave request updated"));
      },
      onError: () =>
        toast.error(data.t("hr.leave_update_failed", "Failed to update leave request")),
    },
  );
}

function createLeaveRequest(
  payload: AdminLeaveCreatePayload,
  data: LeaveDataState,
  formState: LeaveFormController,
) {
  data.requestLeave.mutate(payload, {
    onSuccess: () => {
      formState.closeForm();
      toast.success(data.t("hr.leave_submitted", "Leave request submitted"));
    },
    onError: () => toast.error(data.t("hr.leave_submit_failed", "Failed to submit leave request")),
  });
}

function updateLeaveStatus(id: string, status: AdminLeaveDecisionStatus, data: LeaveDataState) {
  data.updateStatus.mutate(
    { id, status },
    {
      onSuccess: () =>
        toast.success(
          data.t("hr.leave_status_updated", {
            defaultValue: `Leave ${status}`,
            status,
          }),
        ),
      onError: () => toast.error(data.t("hr.leave_status_failed", "Failed to update status")),
    },
  );
}

function confirmDeleteLeave(data: LeaveDataState) {
  if (!data.deleteTarget) return;

  data.deleteLeave.mutate(data.deleteTarget, {
    onSuccess: () => {
      data.setDeleteTarget(null);
      toast.success(data.t("hr.leave_deleted", "Leave request deleted"));
    },
    onError: () => toast.error(data.t("hr.leave_delete_failed", "Failed to delete leave request")),
  });
}
