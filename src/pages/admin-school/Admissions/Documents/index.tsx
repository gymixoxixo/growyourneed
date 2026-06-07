import {
  Archive,
  CheckCircle,
  Edit3,
  ExternalLink,
  File,
  FileText,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { isAxiosError } from "axios";
import { motion } from "motion/react";
import { useMemo, useState, type ElementType, type FormEvent } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type {
  DocumentCreatePayload,
  DocumentListFilters,
  DocumentRecord,
  DocumentStatus,
  DocumentUpdatePayload,
} from "../../../../../shared/documents";
import { documentStatuses } from "../../../../../shared/documents";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useCreateDocument,
  useDeleteDocument,
  useDocuments,
  useUpdateDocument,
} from "../../../../hooks/admin-school/useDocuments";

const STATUS_COLORS: Record<DocumentStatus, string> = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  archived: "bg-gray-100 text-gray-600 border-gray-200",
};

const STATUS_ICONS: Record<DocumentStatus, ElementType> = {
  active: CheckCircle,
  archived: Archive,
};

type DocumentTab = "all" | DocumentStatus;

interface DocumentTabConfig {
  key: DocumentTab;
  labelKey: string;
  fallback: string;
  icon: ElementType;
}

const TABS: DocumentTabConfig[] = [
  { key: "all", labelKey: "documents.tabs.all", fallback: "All", icon: FileText },
  {
    key: "active",
    labelKey: "documents.tabs.active",
    fallback: "Active",
    icon: CheckCircle,
  },
  {
    key: "archived",
    labelKey: "documents.tabs.archived",
    fallback: "Archived",
    icon: Archive,
  },
];

interface DocumentFormState {
  title: string;
  type: string;
  content: string;
  file_url: string;
  status: DocumentStatus;
}

const emptyForm: DocumentFormState = {
  title: "",
  type: "general",
  content: "",
  file_url: "",
  status: "active",
};

function createEmptyForm(): DocumentFormState {
  return { ...emptyForm };
}

function buildFormPayload(form: DocumentFormState): DocumentCreatePayload {
  return {
    title: form.title.trim(),
    type: form.type.trim(),
    content: form.content.trim(),
    file_url: form.file_url.trim().length > 0 ? form.file_url.trim() : null,
    status: form.status,
  };
}

function buildUpdatePayload(
  id: string,
  form: DocumentFormState,
): DocumentUpdatePayload {
  return {
    id,
    ...buildFormPayload(form),
  };
}

function buildDocumentForm(document: DocumentRecord): DocumentFormState {
  return {
    title: document.title,
    type: document.type ?? "general",
    content: document.content ?? "",
    file_url: document.file_url ?? "",
    status: document.status,
  };
}

function getErrorMessage(error: Error, fallback: string): string {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }
  return fallback;
}

function toDocumentStatus(value: string): DocumentStatus {
  return documentStatuses.find((status) => status === value) ?? "active";
}

export default function Documents() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<DocumentTab>("all");
  const [search, setSearch] = useState("");
  const documentFilters: DocumentListFilters = useMemo(
    () => ({
      status: activeTab === "all" ? undefined : activeTab,
      search: search.trim().length > 0 ? search.trim() : undefined,
    }),
    [activeTab, search],
  );
  const {
    data: allDocuments,
    isLoading: isStatsLoading,
    isError: isStatsError,
    refetch: refetchStats,
  } = useDocuments();
  const {
    data: visibleDocuments,
    isLoading: isListLoading,
    isError: isListError,
    refetch: refetchList,
  } = useDocuments(documentFilters);
  const createDoc = useCreateDocument();
  const updateDoc = useUpdateDocument();
  const deleteDoc = useDeleteDocument();

  const [showEditor, setShowEditor] = useState(false);
  const [form, setForm] = useState<DocumentFormState>(createEmptyForm);
  const [editingDocument, setEditingDocument] = useState<DocumentRecord | null>(
    null,
  );
  const [detailItem, setDetailItem] = useState<DocumentRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentRecord | null>(null);

  const documents = allDocuments ?? [];
  const filtered = visibleDocuments ?? [];
  const isLoading = isStatsLoading || isListLoading;
  const isError = isStatsError || isListError;

  const stats = useMemo(
    () => ({
      total: documents?.length ?? 0,
      active:
        documents?.filter((document) => document.status === "active").length ??
        0,
      archived:
        documents?.filter((document) => document.status === "archived")
          .length ?? 0,
    }),
    [documents],
  );

  const summaryItems = [
    {
      key: "total",
      label: t("documents.summary.total", "Total Documents"),
      value: stats.total,
      icon: FileText,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "active",
      label: t("documents.summary.active", "Active"),
      value: stats.active,
      icon: CheckCircle,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "archived",
      label: t("documents.summary.archived", "Archived"),
      value: stats.archived,
      icon: Archive,
      iconClassName: "text-gray-600",
      iconContainerClassName: "bg-gray-100",
      surfaceClassName: "ring-gray-100",
    },
  ] as const;

  const statusLabel = (status: DocumentStatus) =>
    t(`documents.status.${status}`, status === "active" ? "Active" : "Archived");

  const openCreate = () => {
    setEditingDocument(null);
    setForm(createEmptyForm());
    setShowEditor(true);
  };

  const openEdit = (document: DocumentRecord) => {
    setDetailItem(null);
    setEditingDocument(document);
    setForm(buildDocumentForm(document));
    setShowEditor(true);
  };

  const closeEditor = (force = false) => {
    if (!force && (createDoc.isPending || updateDoc.isPending)) return;
    setShowEditor(false);
    setEditingDocument(null);
    setForm(createEmptyForm());
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload = buildFormPayload(form);
    try {
      if (editingDocument) {
        await updateDoc.mutateAsync(
          buildUpdatePayload(editingDocument.id, form),
        );
        toast.success(t("documents.update_success", "Document updated"));
      } else {
        await createDoc.mutateAsync(payload);
        toast.success(t("documents.create_success", "Document created"));
      }
      closeEditor(true);
    } catch (error) {
      const fallback = editingDocument
        ? t("documents.update_failed", "Failed to update document")
        : t("documents.create_failed", "Failed to create document");
      toast.error(
        error instanceof Error ? getErrorMessage(error, fallback) : fallback,
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteDoc.mutateAsync(deleteTarget.id);
      toast.success(t("documents.delete_success", "Document deleted"));
      setDeleteTarget(null);
      if (detailItem?.id === deleteTarget.id) {
        setDetailItem(null);
      }
    } catch (error) {
      const fallback = t("documents.delete_failed", "Failed to delete document");
      toast.error(
        error instanceof Error ? getErrorMessage(error, fallback) : fallback,
      );
    }
  };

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
          "documents.load_failed",
          "Failed to load documents.",
        )}
        onRetry={() => {
          void refetchStats();
          void refetchList();
        }}
      />
    );
  }

  const savePending = createDoc.isPending || updateDoc.isPending;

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
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${
              activeTab === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {t(tab.labelKey, tab.fallback)}
          </button>
        ))}
      </div>

      <div className="flex-1 bg-white rounded-2xl p-4 md:p-6 xl:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 shrink-0">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {t("admissions.documents", "Documents")}
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {t("documents.summary_line", {
                defaultValue:
                  "{{total}} documents - {{active}} active - {{archived}} archived",
                total: stats.total,
                active: stats.active,
                archived: stats.archived,
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer shrink-0 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
          >
            <Plus className="w-4 h-4" />
            {t("documents.add", "Add Document")}
          </button>
        </div>

        <div className="relative mb-4 shrink-0">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={t("documents.search_placeholder", "Search documents")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
          <table className="w-full text-start border-collapse">
            <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
              <tr>
                <th className="py-3 px-4 text-start text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("documents.table.document", "Document")}
                </th>
                <th className="py-3 px-4 text-start text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden md:table-cell">
                  {t("documents.table.type", "Type")}
                </th>
                <th className="py-3 px-4 text-start text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("documents.table.status", "Status")}
                </th>
                <th className="py-3 px-4 text-start text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden lg:table-cell">
                  {t("documents.table.date", "Date")}
                </th>
                <th className="py-3 px-4 text-start text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("documents.table.actions", "Actions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.length > 0 ? (
                filtered.map((document) => {
                  const StatusIcon = STATUS_ICONS[document.status] || File;
                  return (
                    <tr
                      key={document.id}
                      className="hover:bg-gray-50/50 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-medium text-gray-900 text-sm">
                              {document.title}
                            </div>
                            {document.uploaded_by && (
                              <div className="text-xs text-gray-400">
                                {t("documents.uploaded_by", {
                                  defaultValue: "by {{user}}",
                                  user: document.uploaded_by,
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-500 hidden md:table-cell">
                        {document.type || "-"}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[document.status]}`}
                        >
                          <StatusIcon className="w-3 h-3" />
                          {statusLabel(document.status)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-400 hidden lg:table-cell">
                        {document.created_at
                          ? new Date(document.created_at).toLocaleDateString()
                          : "-"}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex gap-1">
                          <button
                            type="button"
                            aria-label={t(
                              "documents.view_document",
                              "View document",
                            )}
                            onClick={() => setDetailItem(document)}
                            className="p-1.5 hover:bg-gray-100 rounded-lg"
                          >
                            <FileText className="w-4 h-4 text-gray-500" />
                          </button>
                          <button
                            type="button"
                            aria-label={t(
                              "documents.edit_document",
                              "Edit document",
                            )}
                            onClick={() => openEdit(document)}
                            className="p-1.5 hover:bg-indigo-50 rounded-lg"
                          >
                            <Edit3 className="w-4 h-4 text-indigo-500" />
                          </button>
                          <button
                            type="button"
                            aria-label={t(
                              "documents.delete_document",
                              "Delete document",
                            )}
                            onClick={() => setDeleteTarget(document)}
                            className="p-1.5 hover:bg-red-50 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4 text-red-400" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-gray-400">
                    {documents?.length
                      ? t("documents.no_matching", "No matching documents")
                      : t("documents.empty", "No documents found")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {detailItem && (
        <div
          className="fixed inset-0 bg-black/30 z-50 flex justify-end"
          onClick={() => setDetailItem(null)}
        >
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl overflow-y-auto"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="p-6 border-b bg-linear-to-r from-indigo-600 to-purple-600 text-white">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-bold">
                  {t("documents.details", "Document Details")}
                </h2>
                <button
                  type="button"
                  aria-label={t("common.close", "Close")}
                  onClick={() => setDetailItem(null)}
                  className="p-2 hover:bg-white/10 rounded-xl"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="text-xl font-bold">{detailItem.title}</div>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    {t("documents.table.type", "Type")}
                  </span>
                  <span className="font-medium">{detailItem.type || "-"}</span>
                </div>
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    {t("documents.table.status", "Status")}
                  </span>
                  <span
                    className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[detailItem.status]}`}
                  >
                    {statusLabel(detailItem.status)}
                  </span>
                </div>
                {detailItem.uploaded_by && (
                  <div className="col-span-2">
                    <span className="text-gray-400 text-xs uppercase block mb-1">
                      {t("documents.uploaded_by_label", "Uploaded By")}
                    </span>
                    <span className="font-medium">
                      {detailItem.uploaded_by}
                    </span>
                  </div>
                )}
              </div>
              {detailItem.content && (
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    {t("documents.content", "Content")}
                  </span>
                  <div className="bg-gray-50 p-4 rounded-xl text-sm text-gray-700 whitespace-pre-wrap max-h-60 overflow-auto">
                    {detailItem.content}
                  </div>
                </div>
              )}
              {detailItem.file_url && (
                <a
                  href={detailItem.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-800"
                >
                  <ExternalLink className="w-4 h-4" />
                  {t("documents.open_file", "Open File")}
                </a>
              )}
              <div className="flex items-center justify-between gap-3 pt-2">
                <div className="text-xs text-gray-400">
                  {t("documents.created", {
                    defaultValue: "Created: {{date}}",
                    date: detailItem.created_at
                      ? new Date(detailItem.created_at).toLocaleDateString()
                      : "-",
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => openEdit(detailItem)}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100"
                >
                  <Edit3 className="w-4 h-4" />
                  {t("common.edit", "Edit")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showEditor && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {editingDocument
                  ? t("documents.edit_title", "Edit Document")
                  : t("documents.new_title", "New Document")}
              </h3>
              <button
                type="button"
                onClick={() => closeEditor()}
                disabled={savePending}
                aria-label={t("common.close", "Close")}
                className="p-1 hover:bg-gray-100 rounded-lg disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("documents.form.title", "Title")} *
                </label>
                <input
                  required
                  value={form.title}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("documents.form.type", "Type")}
                  </label>
                  <select
                    value={form.type}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        type: event.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="general">
                      {t("documents.type.general", "General")}
                    </option>
                    <option value="transcript">
                      {t("documents.type.transcript", "Transcript")}
                    </option>
                    <option value="certificate">
                      {t("documents.type.certificate", "Certificate")}
                    </option>
                    <option value="id">
                      {t("documents.type.id", "ID Document")}
                    </option>
                    <option value="medical">
                      {t("documents.type.medical", "Medical")}
                    </option>
                    <option value="other">
                      {t("documents.type.other", "Other")}
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("documents.form.status", "Status")}
                  </label>
                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        status: toDocumentStatus(event.target.value),
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    {documentStatuses.map((status) => (
                      <option key={status} value={status}>
                        {statusLabel(status)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("documents.form.file_url", "File URL")}
                </label>
                <input
                  value={form.file_url}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      file_url: event.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("documents.form.content", "Content / Notes")}
                </label>
                <textarea
                  rows={4}
                  value={form.content}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      content: event.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={() => closeEditor()}
                disabled={savePending}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl disabled:opacity-50"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={savePending}
                className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2"
              >
                {savePending && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingDocument
                  ? t("common.save", "Save")
                  : t("documents.create", "Create")}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("documents.delete_title", "Delete Document")}
        message={t("documents.delete_message", {
          defaultValue:
            'Delete "{{title}}"? This cannot be undone.',
          title: deleteTarget?.title ?? "",
        })}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteDoc.isPending}
      />
    </motion.div>
  );
}
