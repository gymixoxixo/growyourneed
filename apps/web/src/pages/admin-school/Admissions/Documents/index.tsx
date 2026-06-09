import { isAxiosError } from "axios";
import type { TFunction } from "i18next";
import {
  Archive,
  CheckCircle,
  Edit3,
  ExternalLink,
  FileText,
  Loader2,
  type LucideIcon,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { type FormEvent, type ReactNode, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type DocumentCreatePayload,
  type DocumentListFilters,
  type DocumentRecord,
  type DocumentStatus,
  type DocumentUpdatePayload,
  documentStatuses,
} from "../../../../../shared/documents";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { type SummaryChipItem, SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useCreateDocument,
  useDeleteDocument,
  useDocuments,
  useUpdateDocument,
} from "../../../../hooks/admin-school/useDocuments";

type DocumentTab = "all" | DocumentStatus;
type DocumentFormField = keyof DocumentFormState;

type DocumentStats = {
  total: number;
  active: number;
  archived: number;
};

type DocumentTabConfig = {
  key: DocumentTab;
  labelKey: string;
  fallback: string;
  icon: LucideIcon;
};

type DocumentFormState = {
  title: string;
  type: string;
  content: string;
  file_url: string;
  status: DocumentStatus;
};

const STATUS_COLORS: Record<DocumentStatus, string> = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  archived: "bg-gray-100 text-gray-600 border-gray-200",
};

const STATUS_ICONS: Record<DocumentStatus, LucideIcon> = {
  active: CheckCircle,
  archived: Archive,
};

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

function buildUpdatePayload(id: string, form: DocumentFormState): DocumentUpdatePayload {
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
  const controller = useDocumentsController();

  if (controller.isLoading) {
    return <DocumentsLoadingState />;
  }

  if (controller.isError) {
    return (
      <ErrorState
        message={controller.t("documents.load_failed", "Failed to load documents.")}
        onRetry={controller.retryDocuments}
      />
    );
  }

  return <DocumentsWorkspace controller={controller} />;
}

function useDocumentsController() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<DocumentTab>("all");
  const [search, setSearch] = useState("");
  const labels = useDocumentLabels(t);
  const queryState = useDocumentQueries(activeTab, search);
  const stats = useDocumentStats(queryState.documents);
  const summaryItems = useDocumentSummaryItems(t, stats);
  const editorState = useDocumentEditorState();
  const saveAction = useSaveDocumentAction(t, editorState);
  const deleteAction = useDeleteDocumentAction(t, editorState);

  return {
    t,
    activeTab,
    setActiveTab,
    search,
    setSearch,
    stats,
    summaryItems,
    ...labels,
    ...queryState,
    ...editorState,
    ...saveAction,
    ...deleteAction,
  };
}

function useDocumentQueries(activeTab: DocumentTab, search: string) {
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
  const retryDocuments = async () => {
    await Promise.all([refetchStats(), refetchList()]);
  };

  return {
    documents: allDocuments ?? [],
    filtered: visibleDocuments ?? [],
    isLoading: isStatsLoading || isListLoading,
    isError: isStatsError || isListError,
    retryDocuments,
  };
}

function useDocumentStats(documents: DocumentRecord[]) {
  return useMemo<DocumentStats>(
    () => ({
      total: documents.length,
      active: documents.filter((document) => document.status === "active").length,
      archived: documents.filter((document) => document.status === "archived").length,
    }),
    [documents],
  );
}

function useDocumentLabels(t: TFunction) {
  const statusLabel = (status: DocumentStatus) =>
    t(`documents.status.${status}`, status === "active" ? "Active" : "Archived");
  const tabLabel = (tab: DocumentTabConfig) => t(tab.labelKey, tab.fallback);

  return { statusLabel, tabLabel };
}

function useDocumentSummaryItems(t: TFunction, stats: DocumentStats) {
  return useMemo<SummaryChipItem[]>(
    () => [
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
    ],
    [stats.active, stats.archived, stats.total, t],
  );
}

function useDocumentEditorState() {
  const [showEditor, setShowEditor] = useState(false);
  const [form, setForm] = useState<DocumentFormState>(createEmptyForm);
  const [editingDocument, setEditingDocument] = useState<DocumentRecord | null>(null);
  const [detailItem, setDetailItem] = useState<DocumentRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentRecord | null>(null);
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
  const closeEditor = () => {
    setShowEditor(false);
    setEditingDocument(null);
    setForm(createEmptyForm());
  };
  const updateFormField = (field: DocumentFormField, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  return {
    showEditor,
    form,
    editingDocument,
    detailItem,
    deleteTarget,
    openCreate,
    openEdit,
    closeEditor,
    updateFormField,
    setDetailItem,
    setDeleteTarget,
  };
}

function useSaveDocumentAction(
  t: TFunction,
  editorState: ReturnType<typeof useDocumentEditorState>,
) {
  const createDoc = useCreateDocument();
  const updateDoc = useUpdateDocument();
  const savePending = createDoc.isPending || updateDoc.isPending;
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      if (editorState.editingDocument) {
        await updateDoc.mutateAsync(
          buildUpdatePayload(editorState.editingDocument.id, editorState.form),
        );
        toast.success(t("documents.update_success", "Document updated"));
      } else {
        await createDoc.mutateAsync(buildFormPayload(editorState.form));
        toast.success(t("documents.create_success", "Document created"));
      }
      editorState.closeEditor();
    } catch (error) {
      toast.error(getDocumentActionError(error, t, editorState.editingDocument));
    }
  };

  return { handleSubmit, savePending };
}

function useDeleteDocumentAction(
  t: TFunction,
  editorState: ReturnType<typeof useDocumentEditorState>,
) {
  const deleteDoc = useDeleteDocument();
  const handleDelete = async () => {
    if (!editorState.deleteTarget) return;
    try {
      await deleteDoc.mutateAsync(editorState.deleteTarget.id);
      toast.success(t("documents.delete_success", "Document deleted"));
      editorState.setDeleteTarget(null);
      if (editorState.detailItem?.id === editorState.deleteTarget.id) {
        editorState.setDetailItem(null);
      }
    } catch (error) {
      const fallback = t("documents.delete_failed", "Failed to delete document");
      toast.error(error instanceof Error ? getErrorMessage(error, fallback) : fallback);
    }
  };

  return { handleDelete, deletePending: deleteDoc.isPending };
}

function getDocumentActionError(
  error: unknown,
  t: TFunction,
  editingDocument: DocumentRecord | null,
) {
  const fallback = editingDocument
    ? t("documents.update_failed", "Failed to update document")
    : t("documents.create_failed", "Failed to create document");
  return error instanceof Error ? getErrorMessage(error, fallback) : fallback;
}

type DocumentsController = ReturnType<typeof useDocumentsController>;

function DocumentsLoadingState() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
    </div>
  );
}

function DocumentsWorkspace({ controller }: { controller: DocumentsController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex min-h-0 flex-1 flex-col gap-4 px-1 sm:px-2 md:gap-6 md:px-4"
    >
      <SummaryChipStrip items={controller.summaryItems} />
      <DocumentTabs controller={controller} />
      <DocumentsPanel controller={controller} />
      <DocumentOverlays controller={controller} />
    </motion.div>
  );
}

function DocumentTabs({ controller }: { controller: DocumentsController }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {TABS.map((tab) => (
        <DocumentTabButton key={tab.key} tab={tab} controller={controller} />
      ))}
    </div>
  );
}

function DocumentTabButton({
  tab,
  controller,
}: {
  tab: DocumentTabConfig;
  controller: DocumentsController;
}) {
  const isActive = controller.activeTab === tab.key;
  const Icon = tab.icon;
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
      <Icon className="h-4 w-4" />
      {controller.tabLabel(tab)}
    </button>
  );
}

function DocumentsPanel({ controller }: { controller: DocumentsController }) {
  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white p-4 shadow-sm md:p-6 xl:p-8">
      <DocumentsPanelHeader controller={controller} />
      <DocumentSearch controller={controller} />
      <DocumentsTable controller={controller} />
    </section>
  );
}

function DocumentsPanelHeader({ controller }: { controller: DocumentsController }) {
  return (
    <div className="mb-5 flex shrink-0 flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div>
        <h2 className="text-xl font-bold text-gray-900">
          {controller.t("admissions.documents", "Documents")}
        </h2>
        <DocumentsSummaryLine controller={controller} />
      </div>
      <button
        type="button"
        onClick={controller.openCreate}
        className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-indigo-700"
      >
        <Plus className="h-4 w-4" />
        {controller.t("documents.add", "Add Document")}
      </button>
    </div>
  );
}

function DocumentsSummaryLine({ controller }: { controller: DocumentsController }) {
  return (
    <p className="mt-0.5 text-sm text-gray-500">
      {controller.t("documents.summary_line", {
        defaultValue: "{{total}} documents - {{active}} active - {{archived}} archived",
        total: controller.stats.total,
        active: controller.stats.active,
        archived: controller.stats.archived,
      })}
    </p>
  );
}

function DocumentSearch({ controller }: { controller: DocumentsController }) {
  return (
    <div className="relative mb-4 shrink-0">
      <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
      <input
        type="text"
        placeholder={controller.t("documents.search_placeholder", "Search documents")}
        value={controller.search}
        onChange={(event) => controller.setSearch(event.target.value)}
        className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 ps-10 pe-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function DocumentsTable({ controller }: { controller: DocumentsController }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-2xl border border-gray-100">
      <table className="w-full border-collapse text-start">
        <DocumentsTableHead t={controller.t} />
        <tbody className="divide-y divide-gray-100">
          {controller.filtered.length > 0 ? (
            controller.filtered.map((document) => (
              <DocumentRow key={document.id} document={document} controller={controller} />
            ))
          ) : (
            <DocumentsEmptyRow controller={controller} />
          )}
        </tbody>
      </table>
    </div>
  );
}

function DocumentsTableHead({ t }: { t: TFunction }) {
  return (
    <thead className="sticky top-0 z-10 bg-gray-50/50 backdrop-blur-sm">
      <tr>
        <TableHeader>{t("documents.table.document", "Document")}</TableHeader>
        <TableHeader className="hidden md:table-cell">
          {t("documents.table.type", "Type")}
        </TableHeader>
        <TableHeader>{t("documents.table.status", "Status")}</TableHeader>
        <TableHeader className="hidden lg:table-cell">
          {t("documents.table.date", "Date")}
        </TableHeader>
        <TableHeader>{t("documents.table.actions", "Actions")}</TableHeader>
      </tr>
    </thead>
  );
}

function TableHeader({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <th
      className={`border-b border-gray-100 px-4 py-3 text-start text-xs font-semibold uppercase tracking-wider text-gray-500 ${className}`}
    >
      {children}
    </th>
  );
}

function DocumentRow({
  document,
  controller,
}: {
  document: DocumentRecord;
  controller: DocumentsController;
}) {
  return (
    <tr className="transition-colors hover:bg-gray-50/50">
      <td className="px-4 py-3">
        <DocumentTitleCell document={document} t={controller.t} />
      </td>
      <td className="hidden px-4 py-3 text-sm text-gray-500 md:table-cell">
        {document.type || "-"}
      </td>
      <td className="px-4 py-3">
        <DocumentStatusBadge status={document.status} statusLabel={controller.statusLabel} />
      </td>
      <td className="hidden px-4 py-3 text-xs text-gray-400 lg:table-cell">
        {formatDocumentDate(document.created_at)}
      </td>
      <td className="px-4 py-3">
        <DocumentRowActions document={document} controller={controller} />
      </td>
    </tr>
  );
}

function DocumentTitleCell({ document, t }: { document: DocumentRecord; t: TFunction }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
        <FileText className="h-4 w-4" />
      </div>
      <div>
        <div className="text-sm font-medium text-gray-900">{document.title}</div>
        {document.uploaded_by ? (
          <div className="text-xs text-gray-400">
            {t("documents.uploaded_by", {
              defaultValue: "by {{user}}",
              user: document.uploaded_by,
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function DocumentStatusBadge({
  status,
  statusLabel,
}: {
  status: DocumentStatus;
  statusLabel: (status: DocumentStatus) => string;
}) {
  const StatusIcon = STATUS_ICONS[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${STATUS_COLORS[status]}`}
    >
      <StatusIcon className="h-3 w-3" />
      {statusLabel(status)}
    </span>
  );
}

function DocumentRowActions({
  document,
  controller,
}: {
  document: DocumentRecord;
  controller: DocumentsController;
}) {
  return (
    <div className="flex gap-1">
      <IconAction
        label={controller.t("documents.view_document", "View document")}
        onClick={() => controller.setDetailItem(document)}
      >
        <FileText className="h-4 w-4 text-gray-500" />
      </IconAction>
      <IconAction
        label={controller.t("documents.edit_document", "Edit document")}
        onClick={() => controller.openEdit(document)}
        className="hover:bg-indigo-50"
      >
        <Edit3 className="h-4 w-4 text-indigo-500" />
      </IconAction>
      <IconAction
        label={controller.t("documents.delete_document", "Delete document")}
        onClick={() => controller.setDeleteTarget(document)}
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
  children,
  className = "hover:bg-gray-100",
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`rounded-lg p-1.5 ${className}`}
    >
      {children}
    </button>
  );
}

function DocumentsEmptyRow({ controller }: { controller: DocumentsController }) {
  return (
    <tr>
      <td colSpan={5} className="py-12 text-center text-gray-400">
        {controller.documents.length > 0
          ? controller.t("documents.no_matching", "No matching documents")
          : controller.t("documents.empty", "No documents found")}
      </td>
    </tr>
  );
}

function DocumentOverlays({ controller }: { controller: DocumentsController }) {
  return (
    <>
      <DocumentDetailDrawer controller={controller} />
      <DocumentEditorModal controller={controller} />
      <ConfirmModal
        isOpen={Boolean(controller.deleteTarget)}
        title={controller.t("documents.delete_title", "Delete Document")}
        message={controller.t("documents.delete_message", {
          defaultValue: 'Delete "{{title}}"? This cannot be undone.',
          title: controller.deleteTarget?.title ?? "",
        })}
        onConfirm={controller.handleDelete}
        onCancel={() => controller.setDeleteTarget(null)}
        loading={controller.deletePending}
      />
    </>
  );
}

function DocumentDetailDrawer({ controller }: { controller: DocumentsController }) {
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
        <DocumentDetailHeader document={detailItem} controller={controller} />
        <DocumentDetailBody document={detailItem} controller={controller} />
      </motion.aside>
    </div>
  );
}

function DocumentDetailHeader({
  document,
  controller,
}: {
  document: DocumentRecord;
  controller: DocumentsController;
}) {
  return (
    <div className="border-b bg-linear-to-r from-indigo-600 to-purple-600 p-6 text-white">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg font-bold">
          {controller.t("documents.details", "Document Details")}
        </h2>
        <button
          type="button"
          aria-label={controller.t("common.close", "Close")}
          onClick={() => controller.setDetailItem(null)}
          className="rounded-xl p-2 hover:bg-white/10"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="text-xl font-bold">{document.title}</div>
    </div>
  );
}

function DocumentDetailBody({
  document,
  controller,
}: {
  document: DocumentRecord;
  controller: DocumentsController;
}) {
  return (
    <div className="space-y-4 p-6">
      <DocumentDetailFacts document={document} controller={controller} />
      {document.content ? (
        <DocumentTextBlock
          label={controller.t("documents.content", "Content")}
          value={document.content}
        />
      ) : null}
      {document.file_url ? <DocumentFileLink href={document.file_url} t={controller.t} /> : null}
      <DocumentDetailFooter document={document} controller={controller} />
    </div>
  );
}

function DocumentDetailFacts({
  document,
  controller,
}: {
  document: DocumentRecord;
  controller: DocumentsController;
}) {
  return (
    <div className="grid grid-cols-2 gap-4 text-sm">
      <DocumentFact
        label={controller.t("documents.table.type", "Type")}
        value={document.type || "-"}
      />
      <DocumentStatusFact document={document} controller={controller} />
      {document.uploaded_by ? (
        <DocumentFact
          label={controller.t("documents.uploaded_by_label", "Uploaded By")}
          value={document.uploaded_by}
          className="col-span-2"
        />
      ) : null}
    </div>
  );
}

function DocumentStatusFact({
  document,
  controller,
}: {
  document: DocumentRecord;
  controller: DocumentsController;
}) {
  return (
    <div>
      <p className="mb-1 block text-xs uppercase text-gray-400">
        {controller.t("documents.table.status", "Status")}
      </p>
      <span
        className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${STATUS_COLORS[document.status]}`}
      >
        {controller.statusLabel(document.status)}
      </span>
    </div>
  );
}

function DocumentFact({
  label,
  value,
  className = "",
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="mb-1 block text-xs uppercase text-gray-400">{label}</p>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function DocumentTextBlock({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="mb-1 block text-xs uppercase text-gray-400">{label}</p>
      <div className="max-h-60 overflow-auto whitespace-pre-wrap rounded-xl bg-gray-50 p-4 text-sm text-gray-700">
        {value}
      </div>
    </div>
  );
}

function DocumentFileLink({ href, t }: { href: string; t: TFunction }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-800"
    >
      <ExternalLink className="h-4 w-4" />
      {t("documents.open_file", "Open File")}
    </a>
  );
}

function DocumentDetailFooter({
  document,
  controller,
}: {
  document: DocumentRecord;
  controller: DocumentsController;
}) {
  return (
    <div className="flex items-center justify-between gap-3 pt-2">
      <div className="text-xs text-gray-400">
        {controller.t("documents.created", {
          defaultValue: "Created: {{date}}",
          date: formatDocumentDate(document.created_at),
        })}
      </div>
      <button
        type="button"
        onClick={() => controller.openEdit(document)}
        className="inline-flex items-center gap-2 rounded-xl bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-600 hover:bg-indigo-100"
      >
        <Edit3 className="h-4 w-4" />
        {controller.t("common.edit", "Edit")}
      </button>
    </div>
  );
}

function DocumentEditorModal({ controller }: { controller: DocumentsController }) {
  if (!controller.showEditor) {
    return null;
  }

  const title = controller.editingDocument
    ? controller.t("documents.edit_title", "Edit Document")
    : controller.t("documents.new_title", "New Document");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={controller.handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-lg rounded-2xl bg-white shadow-xl"
      >
        <DocumentEditorHeader title={title} controller={controller} />
        <DocumentEditorFields controller={controller} />
        <DocumentEditorActions controller={controller} />
      </form>
    </div>
  );
}

function DocumentEditorHeader({
  title,
  controller,
}: {
  title: string;
  controller: DocumentsController;
}) {
  return (
    <div className="flex items-center justify-between border-b p-5">
      <h3 className="text-lg font-bold">{title}</h3>
      <button
        type="button"
        onClick={controller.closeEditor}
        disabled={controller.savePending}
        aria-label={controller.t("common.close", "Close")}
        className="rounded-lg p-1 hover:bg-gray-100 disabled:opacity-50"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function DocumentEditorFields({ controller }: { controller: DocumentsController }) {
  return (
    <div className="space-y-4 p-5">
      <TextInputField
        id="document-title"
        label={`${controller.t("documents.form.title", "Title")} *`}
        value={controller.form.title}
        onChange={(value) => controller.updateFormField("title", value)}
        required
      />
      <DocumentTypeStatusFields controller={controller} />
      <TextInputField
        id="document-file-url"
        label={controller.t("documents.form.file_url", "File URL")}
        value={controller.form.file_url}
        onChange={(value) => controller.updateFormField("file_url", value)}
      />
      <DocumentContentField controller={controller} />
    </div>
  );
}

function DocumentTypeStatusFields({ controller }: { controller: DocumentsController }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <DocumentTypeField controller={controller} />
      <DocumentStatusField controller={controller} />
    </div>
  );
}

function TextInputField({
  id,
  label,
  value,
  onChange,
  required = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-gray-600">
        {label}
      </label>
      <input
        id={id}
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function DocumentTypeField({ controller }: { controller: DocumentsController }) {
  return (
    <div>
      <label htmlFor="document-type" className="mb-1 block text-xs font-medium text-gray-600">
        {controller.t("documents.form.type", "Type")}
      </label>
      <select
        id="document-type"
        value={controller.form.type}
        onChange={(event) => controller.updateFormField("type", event.target.value)}
        className="w-full cursor-pointer rounded-xl border border-gray-200 px-3 py-2 text-sm"
      >
        <option value="general">{controller.t("documents.type.general", "General")}</option>
        <option value="transcript">
          {controller.t("documents.type.transcript", "Transcript")}
        </option>
        <option value="certificate">
          {controller.t("documents.type.certificate", "Certificate")}
        </option>
        <option value="id">{controller.t("documents.type.id", "ID Document")}</option>
        <option value="medical">{controller.t("documents.type.medical", "Medical")}</option>
        <option value="other">{controller.t("documents.type.other", "Other")}</option>
      </select>
    </div>
  );
}

function DocumentStatusField({ controller }: { controller: DocumentsController }) {
  return (
    <div>
      <label htmlFor="document-status" className="mb-1 block text-xs font-medium text-gray-600">
        {controller.t("documents.form.status", "Status")}
      </label>
      <select
        id="document-status"
        value={controller.form.status}
        onChange={(event) =>
          controller.updateFormField("status", toDocumentStatus(event.target.value))
        }
        className="w-full cursor-pointer rounded-xl border border-gray-200 px-3 py-2 text-sm"
      >
        {documentStatuses.map((status) => (
          <option key={status} value={status}>
            {controller.statusLabel(status)}
          </option>
        ))}
      </select>
    </div>
  );
}

function DocumentContentField({ controller }: { controller: DocumentsController }) {
  return (
    <div>
      <label htmlFor="document-content" className="mb-1 block text-xs font-medium text-gray-600">
        {controller.t("documents.form.content", "Content / Notes")}
      </label>
      <textarea
        id="document-content"
        rows={4}
        value={controller.form.content}
        onChange={(event) => controller.updateFormField("content", event.target.value)}
        className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function DocumentEditorActions({ controller }: { controller: DocumentsController }) {
  return (
    <div className="flex justify-end gap-3 border-t p-5">
      <button
        type="button"
        onClick={controller.closeEditor}
        disabled={controller.savePending}
        className="rounded-xl px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
      >
        {controller.t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={controller.savePending}
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {controller.savePending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {controller.editingDocument
          ? controller.t("common.save", "Save")
          : controller.t("documents.create", "Create")}
      </button>
    </div>
  );
}

function formatDocumentDate(value: string | null | undefined) {
  return value ? new Date(value).toLocaleDateString() : "-";
}
