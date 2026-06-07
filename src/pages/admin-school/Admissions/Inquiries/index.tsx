import {
  Archive,
  CheckCircle,
  Clock,
  Edit2,
  Eye,
  Inbox,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { isAxiosError } from "axios";
import { motion } from "motion/react";
import { useMemo, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { adminInquiryStatuses } from "../../../../../shared/admin-inquiries";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useCreateInquiry,
  useDeleteInquiry,
  useInquiries,
  useUpdateInquiry,
  useUpdateInquiryStatus,
  type CreateInquiryPayload,
  type Inquiry,
  type InquiryStatus,
  type UpdateInquiryPayload,
} from "../../../../hooks/admin-school/useInquiries";

type InquiryTab = "all" | InquiryStatus;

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

interface InquiryFormData {
  name: string;
  email: string;
  phone: string;
  message: string;
  source: string;
}

const emptyForm: InquiryFormData = {
  name: "",
  email: "",
  phone: "",
  message: "",
  source: "website",
};

function createEmptyForm(): InquiryFormData {
  return { ...emptyForm };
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

function buildUpdateInquiryPayload(
  id: string,
  form: InquiryFormData,
): UpdateInquiryPayload {
  return {
    id,
    ...buildInquiryPayload(form),
  };
}

export default function Inquiries() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<InquiryTab>("all");
  const [search, setSearch] = useState("");
  const inquiryFilters = useMemo(
    () => ({
      status: activeTab === "all" ? undefined : activeTab,
      search: search.trim().length > 0 ? search.trim() : undefined,
    }),
    [activeTab, search],
  );

  const {
    data: allInquiries,
    isLoading: isSummaryLoading,
    isError: isSummaryError,
    refetch: refetchSummary,
  } = useInquiries();
  const {
    data: visibleInquiries,
    isLoading: isListLoading,
    isError: isListError,
    refetch: refetchList,
  } = useInquiries(inquiryFilters);
  const createInquiry = useCreateInquiry();
  const updateInquiry = useUpdateInquiry();
  const updateStatus = useUpdateInquiryStatus();
  const deleteInquiry = useDeleteInquiry();

  const [showCreate, setShowCreate] = useState(false);
  const [editingInquiry, setEditingInquiry] = useState<Inquiry | null>(null);
  const [form, setForm] = useState<InquiryFormData>(createEmptyForm);
  const [detailItem, setDetailItem] = useState<Inquiry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const inquiries = allInquiries ?? [];
  const filtered = visibleInquiries ?? [];
  const isLoading = isSummaryLoading || isListLoading;
  const isError = isSummaryError || isListError;

  const stats = useMemo(
    () => ({
      total: inquiries.length,
      pending: inquiries.filter((i) => i.status === "pending").length,
      responded: inquiries.filter((i) => i.status === "responded").length,
      converted: inquiries.filter((i) => i.status === "converted").length,
      closed: inquiries.filter((i) => i.status === "closed").length,
    }),
    [inquiries],
  );

  const summaryItems = [
    {
      key: "all",
      label: t("admissions.inquiries_all", "All inquiries"),
      value: stats.total,
      icon: Inbox,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "pending",
      label: t("admissions.inquiry_status.pending", "Pending"),
      value: stats.pending,
      icon: Clock,
      iconClassName: "text-amber-600",
      iconContainerClassName: "bg-amber-50",
      surfaceClassName: "ring-amber-100",
    },
    {
      key: "responded",
      label: t("admissions.inquiry_status.responded", "Responded"),
      value: stats.responded,
      icon: CheckCircle,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "converted",
      label: t("admissions.inquiry_status.converted", "Converted"),
      value: stats.converted,
      icon: MessageSquare,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
  ];

  const responseRate =
    stats.total > 0
      ? Math.round(
          ((stats.responded + stats.converted + stats.closed) / stats.total) *
            100,
        )
      : 0;

  const statusLabel = (status: InquiryStatus) =>
    t(`admissions.inquiry_status.${status}`, STATUS_CONFIG[status].label);

  const tabLabel = (tab: InquiryTab) =>
    tab === "all"
      ? t("common.all", "All")
      : statusLabel(tab);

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
    setForm({
      name: inquiry.name,
      email: inquiry.email,
      phone: inquiry.phone ?? "",
      message: inquiry.message,
      source: inquiry.source ?? "",
    });
    setDetailItem(null);
    setShowCreate(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (editingInquiry) {
        const updated = await updateInquiry.mutateAsync(
          buildUpdateInquiryPayload(editingInquiry.id, form),
        );
        setDetailItem((current) =>
          current?.id === updated.id ? updated : current,
        );
        toast.success(t("admissions.inquiry_updated", "Inquiry updated"));
      } else {
        await createInquiry.mutateAsync(buildInquiryPayload(form));
        toast.success(t("admissions.inquiry_created", "Inquiry created"));
      }
      closeForm();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? getErrorMessage(
              err,
              t("admissions.inquiry_save_error", "Failed to save inquiry"),
            )
          : t("admissions.inquiry_save_error", "Failed to save inquiry"),
      );
    }
  };

  const handleStatusChange = async (id: string, status: InquiryStatus) => {
    try {
      const updated = await updateStatus.mutateAsync({ id, status });
      setDetailItem((current) => (current?.id === id ? updated : current));
      toast.success(
        t("admissions.inquiry_status_updated", "Status updated to {{status}}", {
          status: statusLabel(status),
        }),
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? getErrorMessage(
              err,
              t("admissions.inquiry_status_error", "Failed to update status"),
            )
          : t("admissions.inquiry_status_error", "Failed to update status"),
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteInquiry.mutateAsync(deleteTarget);
      toast.success(t("admissions.inquiry_deleted", "Inquiry deleted"));
      setDeleteTarget(null);
      if (detailItem?.id === deleteTarget) setDetailItem(null);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? getErrorMessage(
              err,
              t("admissions.inquiry_delete_error", "Failed to delete inquiry"),
            )
          : t("admissions.inquiry_delete_error", "Failed to delete inquiry"),
      );
    }
  };

  const saving = createInquiry.isPending || updateInquiry.isPending;

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        message={t(
          "admissions.inquiries_load_error",
          "Failed to load inquiries.",
        )}
        onRetry={() => {
          void refetchSummary();
          void refetchList();
        }}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <SummaryChipStrip items={summaryItems.map((item) => ({ ...item }))} />

      <div className="flex items-center gap-2 flex-wrap">
        {TABS.map((tab) => (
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
            {tabLabel(tab.key)}
          </button>
        ))}
      </div>

      <div className="flex-1 bg-white rounded-2xl p-4 md:p-6 xl:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 shrink-0">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {t("admissions.inquiries", "Inquiries")}
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {t(
                "admissions.inquiries_summary",
                "{{total}} inquiries - {{pending}} pending - {{rate}}% response rate",
                {
                  total: stats.total,
                  pending: stats.pending,
                  rate: responseRate,
                },
              )}
            </p>
          </div>
          <button
            onClick={openCreate}
            className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer shrink-0 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
          >
            <Plus className="w-4 h-4" />{" "}
            {t("admissions.new_inquiry", "New inquiry")}
          </button>
        </div>

        <div className="relative mb-4 shrink-0">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={t(
              "admissions.search_inquiries",
              "Search inquiries...",
            )}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex-1 min-h-0 overflow-auto space-y-3">
          {filtered.length > 0 ? (
            filtered.map((inq) => {
              const cfg = STATUS_CONFIG[inq.status];
              return (
                <div
                  key={inq.id}
                  className="border border-gray-100 rounded-xl p-4 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <h3 className="font-semibold text-gray-900 text-sm">
                          {inq.name}
                        </h3>
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${cfg.bg} ${cfg.color} ${cfg.border}`}
                        >
                          {statusLabel(inq.status)}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 text-xs text-gray-400 mb-2">
                        <span className="flex items-center gap-1">
                          <Mail className="w-3 h-3" /> {inq.email}
                        </span>
                        {inq.phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3" /> {inq.phone}
                          </span>
                        )}
                        {inq.source && (
                          <span className="capitalize">{inq.source}</span>
                        )}
                      </div>
                      <p className="text-sm text-gray-600 line-clamp-2">
                        {inq.message}
                      </p>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setDetailItem(inq)}
                        className="p-1.5 hover:bg-gray-100 rounded-lg"
                        title={t("common.view", "View")}
                      >
                        <Eye className="w-4 h-4 text-gray-500" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(inq)}
                        className="p-1.5 hover:bg-gray-100 rounded-lg"
                        title={t("common.edit", "Edit")}
                      >
                        <Edit2 className="w-4 h-4 text-gray-500" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(inq.id)}
                        className="p-1.5 hover:bg-red-50 rounded-lg"
                        title={t("common.delete", "Delete")}
                      >
                        <Trash2 className="w-4 h-4 text-red-400" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="flex items-center justify-center h-full text-gray-400 text-sm">
              {t("admissions.no_inquiries", "No inquiries found.")}
            </div>
          )}
        </div>
      </div>

      {detailItem && (
        <div
          className="fixed inset-0 bg-black/30 z-50 flex justify-end"
          onClick={() => setDetailItem(null)}
        >
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b bg-linear-to-r from-indigo-600 to-purple-600 text-white">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-bold">
                  {t("admissions.inquiryDetail", "Inquiry Detail")}
                </h2>
                <button
                  type="button"
                  onClick={() => setDetailItem(null)}
                  className="p-2 hover:bg-white/10 rounded-xl"
                  aria-label={t("common.close", "Close")}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="text-xl font-bold">{detailItem.name}</div>
            </div>
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="text-gray-400 text-xs uppercase block mb-1">
                    {t("common.email", "Email")}
                  </label>
                  <span className="font-medium">{detailItem.email}</span>
                </div>
                <div>
                  <label className="text-gray-400 text-xs uppercase block mb-1">
                    {t("common.phone", "Phone")}
                  </label>
                  <span className="font-medium">
                    {detailItem.phone || "-"}
                  </span>
                </div>
                <div>
                  <label className="text-gray-400 text-xs uppercase block mb-1">
                    {t("admissions.source", "Source")}
                  </label>
                  <span className="font-medium capitalize">
                    {detailItem.source || "-"}
                  </span>
                </div>
                <div>
                  <label className="text-gray-400 text-xs uppercase block mb-1">
                    {t("common.status", "Status")}
                  </label>
                  <span className="font-medium">
                    {statusLabel(detailItem.status)}
                  </span>
                </div>
              </div>

              <div>
                <label className="text-gray-400 text-xs uppercase block mb-1">
                  {t("admissions.message", "Message")}
                </label>
                <div className="bg-gray-50 p-4 rounded-xl text-sm text-gray-700 whitespace-pre-wrap">
                  {detailItem.message}
                </div>
              </div>

              {detailItem.notes && (
                <div>
                  <label className="text-gray-400 text-xs uppercase block mb-1">
                    {t("common.notes", "Notes")}
                  </label>
                  <div className="bg-gray-50 p-4 rounded-xl text-sm text-gray-700 whitespace-pre-wrap">
                    {detailItem.notes}
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs text-gray-400 uppercase block mb-2">
                  {t("admissions.change_status", "Change status")}
                </label>
                <div className="flex flex-wrap gap-2">
                  {adminInquiryStatuses
                    .filter((status) => status !== detailItem.status)
                    .map((status) => {
                      const cfg = STATUS_CONFIG[status];
                      return (
                        <button
                          key={status}
                          onClick={() => {
                            void handleStatusChange(detailItem.id, status);
                          }}
                          disabled={updateStatus.isPending}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${cfg.bg} ${cfg.color} ${cfg.border} hover:opacity-80 cursor-pointer`}
                        >
                          {statusLabel(status)}
                        </button>
                      );
                    })}
                </div>
              </div>
              <div className="text-xs text-gray-400">
                {t("common.created", "Created")}:{" "}
                {new Date(detailItem.created_at).toLocaleDateString()}
              </div>
              <button
                type="button"
                onClick={() => openEdit(detailItem)}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                <Edit2 className="h-4 w-4" />
                {t("common.edit", "Edit")}
              </button>
            </div>
          </div>
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
          >
            <div className="flex items-center justify-between p-5 border-b sticky top-0 bg-white rounded-t-2xl">
              <h3 className="font-bold text-lg">
                {editingInquiry
                  ? t("admissions.edit_inquiry", "Edit inquiry")
                  : t("admissions.new_inquiry", "New inquiry")}
              </h3>
              <button
                type="button"
                onClick={closeForm}
                className="p-1 hover:bg-gray-100 rounded-lg"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("common.name", "Name")} *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("common.email", "Email")} *
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        email: event.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("common.phone", "Phone")}
                  </label>
                  <input
                    value={form.phone}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        phone: event.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("admissions.source", "Source")}
                </label>
                <select
                  value={form.source}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      source: event.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                >
                  <option value="website">
                    {t("admissions.source_website", "Website")}
                  </option>
                  <option value="referral">
                    {t("admissions.source_referral", "Referral")}
                  </option>
                  <option value="social">
                    {t("admissions.source_social", "Social media")}
                  </option>
                  <option value="walk-in">
                    {t("admissions.source_walk_in", "Walk-in")}
                  </option>
                  <option value="phone">
                    {t("admissions.source_phone", "Phone")}
                  </option>
                  <option value="other">{t("common.other", "Other")}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("admissions.message", "Message")} *
                </label>
                <textarea
                  required
                  rows={4}
                  value={form.message}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      message: event.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t sticky bottom-0 bg-white rounded-b-2xl">
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl disabled:opacity-50"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingInquiry
                  ? t("common.update", "Update")
                  : t("common.create", "Create")}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("admissions.delete_inquiry", "Delete inquiry")}
        message={t(
          "admissions.delete_inquiry_message",
          "This will permanently remove this inquiry.",
        )}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteInquiry.isPending}
      />
    </motion.div>
  );
}
