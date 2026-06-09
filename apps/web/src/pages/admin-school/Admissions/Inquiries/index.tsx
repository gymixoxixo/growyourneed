import { isAxiosError } from "axios";
import type { TFunction } from "i18next";
import {
  Archive,
  CheckCircle,
  Clock,
  Edit2,
  Eye,
  Inbox,
  Loader2,
  type LucideIcon,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { type Dispatch, type FormEvent, type SetStateAction, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { adminInquiryStatuses } from "../../../../../shared/admin-inquiries";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { type SummaryChipItem, SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  type CreateInquiryPayload,
  type Inquiry,
  type InquiryStatus,
  type UpdateInquiryPayload,
  useCreateInquiry,
  useDeleteInquiry,
  useInquiries,
  useUpdateInquiry,
  useUpdateInquiryStatus,
} from "../../../../hooks/admin-school/useInquiries";

type InquiryTab = "all" | InquiryStatus;

type InquiryStats = {
  total: number;
  pending: number;
  responded: number;
  converted: number;
  closed: number;
};

type InquiryFormData = {
  name: string;
  email: string;
  phone: string;
  message: string;
  source: string;
};

type InquiryFormField = keyof InquiryFormData;
type SummaryTone = "indigo" | "amber" | "emerald" | "violet";

type SummaryItemInput = {
  key: string;
  label: string;
  value: number;
  icon: LucideIcon;
  tone?: SummaryTone;
};

const STATUS_CONFIG: Record<
  InquiryStatus,
  {
    label: string;
    icon: LucideIcon;
    color: string;
    bg: string;
    border: string;
  }
> = {
  pending: {
    label: "Pending",
    icon: Clock,
    color: "text-amber-700",
    bg: "bg-amber-50",
    border: "border-amber-200",
  },
  responded: {
    label: "Responded",
    icon: CheckCircle,
    color: "text-emerald-700",
    bg: "bg-emerald-50",
    border: "border-emerald-200",
  },
  converted: {
    label: "Converted",
    icon: MessageSquare,
    color: "text-indigo-700",
    bg: "bg-indigo-50",
    border: "border-indigo-200",
  },
  closed: {
    label: "Closed",
    icon: Archive,
    color: "text-gray-600",
    bg: "bg-gray-100",
    border: "border-gray-200",
  },
};

const TABS: ReadonlyArray<{
  key: InquiryTab;
  label: string;
  icon: LucideIcon;
}> = [
  { key: "all", label: "All", icon: Inbox },
  { key: "pending", label: "Pending", icon: Clock },
  { key: "responded", label: "Responded", icon: CheckCircle },
  { key: "converted", label: "Converted", icon: MessageSquare },
  { key: "closed", label: "Closed", icon: Archive },
];

const emptyForm: InquiryFormData = {
  name: "",
  email: "",
  phone: "",
  message: "",
  source: "website",
};

const SUMMARY_TONE_CLASSES: Record<
  SummaryTone,
  Pick<SummaryChipItem, "iconClassName" | "iconContainerClassName" | "surfaceClassName">
> = {
  indigo: {
    iconClassName: "text-indigo-600",
    iconContainerClassName: "bg-indigo-50",
    surfaceClassName: "ring-indigo-100",
  },
  amber: {
    iconClassName: "text-amber-600",
    iconContainerClassName: "bg-amber-50",
    surfaceClassName: "ring-amber-100",
  },
  emerald: {
    iconClassName: "text-emerald-600",
    iconContainerClassName: "bg-emerald-50",
    surfaceClassName: "ring-emerald-100",
  },
  violet: {
    iconClassName: "text-violet-600",
    iconContainerClassName: "bg-violet-50",
    surfaceClassName: "ring-violet-100",
  },
};

function createEmptyForm(): InquiryFormData {
  return { ...emptyForm };
}

function inquiryToForm(inquiry: Inquiry): InquiryFormData {
  return {
    name: inquiry.name,
    email: inquiry.email,
    phone: inquiry.phone ?? "",
    message: inquiry.message,
    source: inquiry.source ?? "",
  };
}

function getErrorMessage(error: Error, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return error.message || fallback;
}

function buildInquiryPayload(form: InquiryFormData): CreateInquiryPayload {
  return {
    name: form.name.trim(),
    email: form.email.trim(),
    phone: form.phone.trim(),
    message: form.message.trim(),
    source: form.source.trim(),
  };
}

function buildUpdateInquiryPayload(id: string, form: InquiryFormData): UpdateInquiryPayload {
  return {
    id,
    ...buildInquiryPayload(form),
  };
}

export default function Inquiries() {
  const controller = useInquiriesController();

  if (controller.isLoading) {
    return <InquiriesLoadingState />;
  }

  if (controller.isError) {
    return (
      <ErrorState
        message={controller.t("admissions.inquiries_load_error", "Failed to load inquiries.")}
        onRetry={controller.retryInquiries}
      />
    );
  }

  return <InquiriesWorkspace controller={controller} />;
}

function useInquiriesController() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<InquiryTab>("all");
  const [search, setSearch] = useState("");
  const labels = useInquiryLabels(t);
  const queryState = useInquiryQueries(activeTab, search);
  const stats = useInquiryStats(queryState.inquiries);
  const summaryItems = useInquirySummaryItems(t, stats);
  const formState = useInquiryFormState();
  const saveAction = useSaveInquiryAction(t, labels.statusLabel, formState);
  const statusAction = useStatusChangeAction(t, labels.statusLabel, formState.setDetailItem);
  const deleteAction = useDeleteInquiryAction(t, formState);
  const responseRate = getResponseRate(stats);

  return {
    t,
    activeTab,
    setActiveTab,
    search,
    setSearch,
    summaryItems,
    stats,
    responseRate,
    ...labels,
    ...queryState,
    ...formState,
    ...saveAction,
    ...statusAction,
    ...deleteAction,
  };
}

function useInquiryQueries(activeTab: InquiryTab, search: string) {
  const inquiryFilters = useMemo(
    () => ({
      status: activeTab === "all" ? undefined : activeTab,
      search: search.trim().length > 0 ? search.trim() : undefined,
    }),
    [activeTab, search],
  );
  const summaryQuery = useInquiries();
  const listQuery = useInquiries(inquiryFilters);
  const { refetch: refetchSummary } = summaryQuery;
  const { refetch: refetchList } = listQuery;
  const retryInquiries = async () => {
    await Promise.all([refetchSummary(), refetchList()]);
  };

  return {
    inquiries: summaryQuery.data ?? [],
    filtered: listQuery.data ?? [],
    isLoading: summaryQuery.isLoading || listQuery.isLoading,
    isError: summaryQuery.isError || listQuery.isError,
    retryInquiries,
  };
}

function useInquiryStats(inquiries: Inquiry[]) {
  return useMemo<InquiryStats>(
    () => ({
      total: inquiries.length,
      pending: inquiries.filter((inquiry) => inquiry.status === "pending").length,
      responded: inquiries.filter((inquiry) => inquiry.status === "responded").length,
      converted: inquiries.filter((inquiry) => inquiry.status === "converted").length,
      closed: inquiries.filter((inquiry) => inquiry.status === "closed").length,
    }),
    [inquiries],
  );
}

function useInquiryLabels(t: TFunction) {
  const statusLabel = (status: InquiryStatus) =>
    t(`admissions.inquiry_status.${status}`, STATUS_CONFIG[status].label);
  const tabLabel = (tab: InquiryTab) => (tab === "all" ? t("common.all", "All") : statusLabel(tab));

  return { statusLabel, tabLabel };
}

function useInquirySummaryItems(t: TFunction, stats: InquiryStats) {
  return useMemo<SummaryChipItem[]>(
    () => [
      createSummaryItem({
        key: "all",
        label: t("admissions.inquiries_all", "All inquiries"),
        value: stats.total,
        icon: Inbox,
      }),
      createSummaryItem({
        key: "pending",
        label: t("admissions.inquiry_status.pending", "Pending"),
        value: stats.pending,
        icon: Clock,
        tone: "amber",
      }),
      createSummaryItem({
        key: "responded",
        label: t("admissions.inquiry_status.responded", "Responded"),
        value: stats.responded,
        icon: CheckCircle,
        tone: "emerald",
      }),
      createSummaryItem({
        key: "converted",
        label: t("admissions.inquiry_status.converted", "Converted"),
        value: stats.converted,
        icon: MessageSquare,
        tone: "violet",
      }),
    ],
    [stats.converted, stats.pending, stats.responded, stats.total, t],
  );
}

function createSummaryItem({
  key,
  label,
  value,
  icon,
  tone = "indigo",
}: SummaryItemInput): SummaryChipItem {
  const toneClasses = SUMMARY_TONE_CLASSES[tone];

  return {
    key,
    label,
    value,
    icon,
    ...toneClasses,
  };
}

function useInquiryFormState() {
  const [showCreate, setShowCreate] = useState(false);
  const [editingInquiry, setEditingInquiry] = useState<Inquiry | null>(null);
  const [form, setForm] = useState<InquiryFormData>(createEmptyForm);
  const [detailItem, setDetailItem] = useState<Inquiry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const closeForm = () => {
    setShowCreate(false);
    setEditingInquiry(null);
    setForm(createEmptyForm());
  };
  const openCreate = () => {
    setEditingInquiry(null);
    setForm(createEmptyForm());
    setShowCreate(true);
  };
  const openEdit = (inquiry: Inquiry) => {
    setEditingInquiry(inquiry);
    setForm(inquiryToForm(inquiry));
    setDetailItem(null);
    setShowCreate(true);
  };
  const updateFormField = (field: InquiryFormField, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  return {
    showCreate,
    editingInquiry,
    form,
    detailItem,
    deleteTarget,
    closeForm,
    openCreate,
    openEdit,
    updateFormField,
    setDetailItem,
    setDeleteTarget,
  };
}

function useSaveInquiryAction(
  t: TFunction,
  statusLabel: (status: InquiryStatus) => string,
  formState: ReturnType<typeof useInquiryFormState>,
) {
  const createInquiry = useCreateInquiry();
  const updateInquiry = useUpdateInquiry();
  const saving = createInquiry.isPending || updateInquiry.isPending;
  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    try {
      if (formState.editingInquiry) {
        const updated = await updateInquiry.mutateAsync(
          buildUpdateInquiryPayload(formState.editingInquiry.id, formState.form),
        );
        formState.setDetailItem((current) => (current?.id === updated.id ? updated : current));
        toast.success(t("admissions.inquiry_updated", "Inquiry updated"));
        formState.closeForm();
        return;
      }
      await createInquiry.mutateAsync(buildInquiryPayload(formState.form));
      toast.success(t("admissions.inquiry_created", "Inquiry created"));
      formState.closeForm();
    } catch (error) {
      toast.error(getInquiryActionError(error, t, "admissions.inquiry_save_error"));
    }
  };

  return { handleSave, saving, statusLabel };
}

function useStatusChangeAction(
  t: TFunction,
  statusLabel: (status: InquiryStatus) => string,
  setDetailItem: Dispatch<SetStateAction<Inquiry | null>>,
) {
  const updateStatus = useUpdateInquiryStatus();
  const handleStatusChange = async (id: string, status: InquiryStatus) => {
    try {
      const updated = await updateStatus.mutateAsync({ id, status });
      setDetailItem((current) => (current?.id === id ? updated : current));
      toast.success(
        t("admissions.inquiry_status_updated", "Status updated to {{status}}", {
          status: statusLabel(status),
        }),
      );
    } catch (error) {
      toast.error(getInquiryActionError(error, t, "admissions.inquiry_status_error"));
    }
  };

  return { handleStatusChange, statusUpdating: updateStatus.isPending };
}

function useDeleteInquiryAction(t: TFunction, formState: ReturnType<typeof useInquiryFormState>) {
  const deleteInquiry = useDeleteInquiry();
  const handleDelete = async () => {
    if (!formState.deleteTarget) return;
    try {
      await deleteInquiry.mutateAsync(formState.deleteTarget);
      toast.success(t("admissions.inquiry_deleted", "Inquiry deleted"));
      formState.setDeleteTarget(null);
      if (formState.detailItem?.id === formState.deleteTarget) {
        formState.setDetailItem(null);
      }
    } catch (error) {
      toast.error(getInquiryActionError(error, t, "admissions.inquiry_delete_error"));
    }
  };

  return { handleDelete, deleting: deleteInquiry.isPending };
}

function getInquiryActionError(error: unknown, t: TFunction, key: string) {
  const fallback = t(key, "Failed to update inquiry");
  return error instanceof Error ? getErrorMessage(error, fallback) : fallback;
}

function getResponseRate(stats: InquiryStats) {
  if (stats.total === 0) {
    return 0;
  }
  return Math.round(((stats.responded + stats.converted + stats.closed) / stats.total) * 100);
}

type InquiriesController = ReturnType<typeof useInquiriesController>;

function InquiriesLoadingState() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
    </div>
  );
}

function InquiriesWorkspace({ controller }: { controller: InquiriesController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex min-h-0 flex-1 flex-col gap-4 px-1 sm:px-2 md:gap-6 md:px-4"
    >
      <SummaryChipStrip items={controller.summaryItems} />
      <InquiryTabs controller={controller} />
      <InquiriesPanel controller={controller} />
      <InquiryOverlays controller={controller} />
    </motion.div>
  );
}

function InquiryTabs({ controller }: { controller: InquiriesController }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {TABS.map((tab) => (
        <InquiryTabButton key={tab.key} tab={tab} controller={controller} />
      ))}
    </div>
  );
}

function InquiryTabButton({
  tab,
  controller,
}: {
  tab: (typeof TABS)[number];
  controller: InquiriesController;
}) {
  const isActive = controller.activeTab === tab.key;
  return (
    <button
      type="button"
      onClick={() => controller.setActiveTab(tab.key)}
      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all ${
        isActive
          ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
          : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
      }`}
    >
      <tab.icon className="h-4 w-4" />
      {controller.tabLabel(tab.key)}
    </button>
  );
}

function InquiriesPanel({ controller }: { controller: InquiriesController }) {
  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white p-4 shadow-sm md:p-6 xl:p-8">
      <InquiriesPanelHeader controller={controller} />
      <InquirySearch controller={controller} />
      <InquiryList controller={controller} />
    </section>
  );
}

function InquiriesPanelHeader({ controller }: { controller: InquiriesController }) {
  return (
    <div className="mb-5 flex shrink-0 flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div>
        <h2 className="text-xl font-bold text-gray-900">
          {controller.t("admissions.inquiries", "Inquiries")}
        </h2>
        <InquiryPanelSummary controller={controller} />
      </div>
      <button
        type="button"
        onClick={controller.openCreate}
        className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-indigo-700"
      >
        <Plus className="h-4 w-4" />
        {controller.t("admissions.new_inquiry", "New inquiry")}
      </button>
    </div>
  );
}

function InquiryPanelSummary({ controller }: { controller: InquiriesController }) {
  return (
    <p className="mt-0.5 text-sm text-gray-500">
      {controller.t(
        "admissions.inquiries_summary",
        "{{total}} inquiries - {{pending}} pending - {{rate}}% response rate",
        {
          total: controller.stats.total,
          pending: controller.stats.pending,
          rate: controller.responseRate,
        },
      )}
    </p>
  );
}

function InquirySearch({ controller }: { controller: InquiriesController }) {
  return (
    <div className="relative mb-4 shrink-0">
      <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
      <input
        type="text"
        placeholder={controller.t("admissions.search_inquiries", "Search inquiries...")}
        value={controller.search}
        onChange={(event) => controller.setSearch(event.target.value)}
        className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 ps-10 pe-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function InquiryList({ controller }: { controller: InquiriesController }) {
  if (controller.filtered.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-gray-400">
        {controller.t("admissions.no_inquiries", "No inquiries found.")}
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 space-y-3 overflow-auto">
      {controller.filtered.map((inquiry) => (
        <InquiryCard key={inquiry.id} inquiry={inquiry} controller={controller} />
      ))}
    </div>
  );
}

function InquiryCard({
  inquiry,
  controller,
}: {
  inquiry: Inquiry;
  controller: InquiriesController;
}) {
  return (
    <article className="rounded-xl border border-gray-100 p-4 transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-gray-900">{inquiry.name}</h3>
            <InquiryStatusBadge status={inquiry.status} statusLabel={controller.statusLabel} />
          </div>
          <InquiryMeta inquiry={inquiry} />
          <p className="line-clamp-2 text-sm text-gray-600">{inquiry.message}</p>
        </div>
        <InquiryCardActions inquiry={inquiry} controller={controller} />
      </div>
    </article>
  );
}

function InquiryStatusBadge({
  status,
  statusLabel,
}: {
  status: InquiryStatus;
  statusLabel: (status: InquiryStatus) => string;
}) {
  const config = STATUS_CONFIG[status];
  return (
    <span
      className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${config.bg} ${config.color} ${config.border}`}
    >
      {statusLabel(status)}
    </span>
  );
}

function InquiryMeta({ inquiry }: { inquiry: Inquiry }) {
  return (
    <div className="mb-2 flex items-center gap-4 text-xs text-gray-400">
      <span className="flex items-center gap-1">
        <Mail className="h-3 w-3" />
        {inquiry.email}
      </span>
      {inquiry.phone ? (
        <span className="flex items-center gap-1">
          <Phone className="h-3 w-3" />
          {inquiry.phone}
        </span>
      ) : null}
      {inquiry.source ? <span className="capitalize">{inquiry.source}</span> : null}
    </div>
  );
}

function InquiryCardActions({
  inquiry,
  controller,
}: {
  inquiry: Inquiry;
  controller: InquiriesController;
}) {
  return (
    <div className="flex shrink-0 gap-1">
      <IconAction
        label={controller.t("common.view", "View")}
        onClick={() => controller.setDetailItem(inquiry)}
      >
        <Eye className="h-4 w-4 text-gray-500" />
      </IconAction>
      <IconAction
        label={controller.t("common.edit", "Edit")}
        onClick={() => controller.openEdit(inquiry)}
      >
        <Edit2 className="h-4 w-4 text-gray-500" />
      </IconAction>
      <IconAction
        label={controller.t("common.delete", "Delete")}
        onClick={() => controller.setDeleteTarget(inquiry.id)}
        className="hover:bg-red-50"
      >
        <Trash2 className="h-4 w-4 text-red-400" />
      </IconAction>
    </div>
  );
}

function IconAction({
  label,
  onClick,
  className = "hover:bg-gray-100",
  children,
}: {
  label: string;
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg p-1.5 ${className}`}
      title={label}
      aria-label={label}
    >
      {children}
    </button>
  );
}

function InquiryOverlays({ controller }: { controller: InquiriesController }) {
  return (
    <>
      <InquiryDetailDrawer controller={controller} />
      <InquiryFormModal controller={controller} />
      <ConfirmModal
        isOpen={Boolean(controller.deleteTarget)}
        title={controller.t("admissions.delete_inquiry", "Delete inquiry")}
        message={controller.t(
          "admissions.delete_inquiry_message",
          "This will permanently remove this inquiry.",
        )}
        onConfirm={controller.handleDelete}
        onCancel={() => controller.setDeleteTarget(null)}
        loading={controller.deleting}
      />
    </>
  );
}

function InquiryDetailDrawer({ controller }: { controller: InquiriesController }) {
  const detailItem = controller.detailItem;

  if (!detailItem) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30">
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        onClick={() => controller.setDetailItem(null)}
        aria-label={controller.t("common.close", "Close")}
      />
      <motion.aside
        role="dialog"
        aria-modal="true"
        className="relative h-full w-full max-w-md overflow-y-auto bg-white shadow-2xl"
      >
        <InquiryDetailHeader inquiry={detailItem} controller={controller} />
        <InquiryDetailBody inquiry={detailItem} controller={controller} />
      </motion.aside>
    </div>
  );
}

function InquiryDetailHeader({
  inquiry,
  controller,
}: {
  inquiry: Inquiry;
  controller: InquiriesController;
}) {
  return (
    <div className="border-b bg-linear-to-r from-indigo-600 to-purple-600 p-6 text-white">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg font-bold">
          {controller.t("admissions.inquiryDetail", "Inquiry Detail")}
        </h2>
        <button
          type="button"
          onClick={() => controller.setDetailItem(null)}
          className="rounded-xl p-2 hover:bg-white/10"
          aria-label={controller.t("common.close", "Close")}
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="text-xl font-bold">{inquiry.name}</div>
    </div>
  );
}

function InquiryDetailBody({
  inquiry,
  controller,
}: {
  inquiry: Inquiry;
  controller: InquiriesController;
}) {
  return (
    <div className="space-y-5 p-6">
      <InquiryDetailFacts inquiry={inquiry} controller={controller} />
      <InquiryTextBlock
        label={controller.t("admissions.message", "Message")}
        value={inquiry.message}
      />
      {inquiry.notes ? (
        <InquiryTextBlock label={controller.t("common.notes", "Notes")} value={inquiry.notes} />
      ) : null}
      <InquiryStatusSection inquiry={inquiry} controller={controller} />
      <InquiryCreatedStamp
        createdAt={inquiry.created_at}
        label={controller.t("common.created", "Created")}
      />
      <button
        type="button"
        onClick={() => controller.openEdit(inquiry)}
        className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
      >
        <Edit2 className="h-4 w-4" />
        {controller.t("common.edit", "Edit")}
      </button>
    </div>
  );
}

function InquiryDetailFacts({
  inquiry,
  controller,
}: {
  inquiry: Inquiry;
  controller: InquiriesController;
}) {
  return (
    <div className="grid grid-cols-2 gap-4 text-sm">
      <InquiryFact label={controller.t("common.email", "Email")} value={inquiry.email} />
      <InquiryFact label={controller.t("common.phone", "Phone")} value={inquiry.phone || "-"} />
      <InquiryFact
        label={controller.t("admissions.source", "Source")}
        value={inquiry.source || "-"}
        capitalize
      />
      <InquiryFact
        label={controller.t("common.status", "Status")}
        value={controller.statusLabel(inquiry.status)}
      />
    </div>
  );
}

function InquiryFact({
  label,
  value,
  capitalize = false,
}: {
  label: string;
  value: string;
  capitalize?: boolean;
}) {
  return (
    <div>
      <p className="mb-1 block text-xs uppercase text-gray-400">{label}</p>
      <span className={`font-medium ${capitalize ? "capitalize" : ""}`}>{value}</span>
    </div>
  );
}

function InquiryTextBlock({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="mb-1 block text-xs uppercase text-gray-400">{label}</p>
      <div className="whitespace-pre-wrap rounded-xl bg-gray-50 p-4 text-sm text-gray-700">
        {value}
      </div>
    </div>
  );
}

function InquiryStatusSection({
  inquiry,
  controller,
}: {
  inquiry: Inquiry;
  controller: InquiriesController;
}) {
  return (
    <div>
      <p className="mb-2 block text-xs uppercase text-gray-400">
        {controller.t("admissions.change_status", "Change status")}
      </p>
      <div className="flex flex-wrap gap-2">
        {adminInquiryStatuses
          .filter((status) => status !== inquiry.status)
          .map((status) => (
            <InquiryStatusOption
              key={status}
              inquiry={inquiry}
              status={status}
              controller={controller}
            />
          ))}
      </div>
    </div>
  );
}

function InquiryStatusOption({
  inquiry,
  status,
  controller,
}: {
  inquiry: Inquiry;
  status: InquiryStatus;
  controller: InquiriesController;
}) {
  const config = STATUS_CONFIG[status];
  const handleClick = () => {
    controller.handleStatusChange(inquiry.id, status);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={controller.statusUpdating}
      className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium hover:opacity-80 ${config.bg} ${config.color} ${config.border}`}
    >
      {controller.statusLabel(status)}
    </button>
  );
}

function InquiryCreatedStamp({ createdAt, label }: { createdAt: string; label: string }) {
  return (
    <div className="text-xs text-gray-400">
      {label}: {new Date(createdAt).toLocaleDateString()}
    </div>
  );
}

function InquiryFormModal({ controller }: { controller: InquiriesController }) {
  if (!controller.showCreate) {
    return null;
  }

  const title = controller.editingInquiry
    ? controller.t("admissions.edit_inquiry", "Edit inquiry")
    : controller.t("admissions.new_inquiry", "New inquiry");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={controller.handleSave}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-2xl bg-white shadow-xl"
      >
        <InquiryFormHeader title={title} controller={controller} />
        <InquiryFormFields controller={controller} />
        <InquiryFormActions controller={controller} />
      </form>
    </div>
  );
}

function InquiryFormHeader({
  title,
  controller,
}: {
  title: string;
  controller: InquiriesController;
}) {
  return (
    <div className="sticky top-0 flex items-center justify-between rounded-t-2xl border-b bg-white p-5">
      <h3 className="text-lg font-bold">{title}</h3>
      <button
        type="button"
        onClick={controller.closeForm}
        className="rounded-lg p-1 hover:bg-gray-100"
        aria-label={controller.t("common.close", "Close")}
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function InquiryFormFields({ controller }: { controller: InquiriesController }) {
  return (
    <div className="space-y-4 p-5">
      <TextInputField
        id="inquiry-name"
        label={`${controller.t("common.name", "Name")} *`}
        value={controller.form.name}
        onChange={(value) => controller.updateFormField("name", value)}
        required
      />
      <InquiryContactFields controller={controller} />
      <InquirySourceField controller={controller} />
      <InquiryMessageField controller={controller} />
    </div>
  );
}

function InquiryContactFields({ controller }: { controller: InquiriesController }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <TextInputField
        id="inquiry-email"
        label={`${controller.t("common.email", "Email")} *`}
        type="email"
        value={controller.form.email}
        onChange={(value) => controller.updateFormField("email", value)}
        required
      />
      <TextInputField
        id="inquiry-phone"
        label={controller.t("common.phone", "Phone")}
        value={controller.form.phone}
        onChange={(value) => controller.updateFormField("phone", value)}
      />
    </div>
  );
}

function TextInputField({
  id,
  label,
  value,
  onChange,
  required = false,
  type = "text",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: "email" | "text";
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-gray-600">
        {label}
      </label>
      <input
        id={id}
        type={type}
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function InquirySourceField({ controller }: { controller: InquiriesController }) {
  return (
    <div>
      <label htmlFor="inquiry-source" className="mb-1 block text-xs font-medium text-gray-600">
        {controller.t("admissions.source", "Source")}
      </label>
      <select
        id="inquiry-source"
        value={controller.form.source}
        onChange={(event) => controller.updateFormField("source", event.target.value)}
        className="w-full cursor-pointer rounded-xl border border-gray-200 px-3 py-2 text-sm"
      >
        <option value="website">{controller.t("admissions.source_website", "Website")}</option>
        <option value="referral">{controller.t("admissions.source_referral", "Referral")}</option>
        <option value="social">{controller.t("admissions.source_social", "Social media")}</option>
        <option value="walk-in">{controller.t("admissions.source_walk_in", "Walk-in")}</option>
        <option value="phone">{controller.t("admissions.source_phone", "Phone")}</option>
        <option value="other">{controller.t("common.other", "Other")}</option>
      </select>
    </div>
  );
}

function InquiryMessageField({ controller }: { controller: InquiriesController }) {
  return (
    <div>
      <label htmlFor="inquiry-message" className="mb-1 block text-xs font-medium text-gray-600">
        {controller.t("admissions.message", "Message")} *
      </label>
      <textarea
        id="inquiry-message"
        required
        rows={4}
        value={controller.form.message}
        onChange={(event) => controller.updateFormField("message", event.target.value)}
        className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function InquiryFormActions({ controller }: { controller: InquiriesController }) {
  return (
    <div className="sticky bottom-0 flex justify-end gap-3 rounded-b-2xl border-t bg-white p-5">
      <button
        type="button"
        onClick={controller.closeForm}
        disabled={controller.saving}
        className="rounded-xl px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
      >
        {controller.t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={controller.saving}
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {controller.saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {controller.editingInquiry
          ? controller.t("common.update", "Update")
          : controller.t("common.create", "Create")}
      </button>
    </div>
  );
}
