import {
  BarChart2,
  Brain,
  Database,
  FileUp,
  FileSearch,
  Loader2,
  Network,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import ConfirmModal from "../../../components/ConfirmModal";
import type { Document } from "../../../types";
import type { IndividualKnowledgeVaultData } from "../../../types/individual";
import {
  type IndividualKnowledgeDocument,
  useCreateIndividualDocument,
  useDeleteIndividualDocument,
  useIndividualKnowledgeDocuments,
  useIndividualKnowledgeVault,
  useIndividualLibraryDocuments,
  useIngestIndividualDocument,
  useIngestIndividualFile,
  useUpdateIndividualDocument,
} from "../../../hooks/individual";
import {
  EmptyState,
  formatDateTime,
  MetricCard,
  SectionCard,
  SectionHeader,
  StatusPill,
} from "../ui";

type DocumentsTab = "library" | "uploads" | "knowledge";

type PillTone = "slate" | "emerald" | "amber" | "rose";

const isApiErrorLike = (
  error: unknown,
): error is { message?: string; response?: { data?: { message?: string } } } =>
  typeof error === "object" && error !== null;

const getErrorMessage = (error: unknown, fallback: string) => {
  if (!isApiErrorLike(error)) {
    return fallback;
  }

  return error.response?.data?.message || error.message || fallback;
};

const getTab = (pathname: string): DocumentsTab => {
  const slug = pathname.split("/").filter(Boolean)[2];
  if (slug === "knowledge") return "knowledge";
  return slug === "uploads" ? "uploads" : "library";
};

const getRouteDocumentId = (pathname: string) => {
  const parts = pathname.split("/").filter(Boolean);
  return parts[0] === "i" &&
    parts[1] === "documents" &&
    parts[2] === "library" &&
    parts[3]
    ? parts[3]
    : null;
};

const getDocumentRoute = (documentId: string) =>
  `/i/documents/library/${encodeURIComponent(documentId)}`;

function DocumentsRetryButton({
  label,
  isBusy,
  onClick,
}: {
  label: string;
  isBusy: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isBusy}
      className="inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {isBusy ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <RefreshCw className="h-4 w-4" />
      )}
      {label}
    </button>
  );
}

export default function IndividualDocumentsPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const tab = getTab(pathname);
  const routeDocumentId = getRouteDocumentId(pathname);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const {
    data: documents = [],
    isLoading,
    isError,
    isFetching: libraryFetching,
    refetch: refetchLibraryDocuments,
  } = useIndividualLibraryDocuments();
  const {
    data: knowledgeDocs = [],
    isLoading: knowledgeDocsLoading,
    isError: knowledgeDocsError,
    isFetching: knowledgeDocsFetching,
    refetch: refetchKnowledgeDocs,
  } = useIndividualKnowledgeDocuments();
  const knowledgeVault = useIndividualKnowledgeVault(tab === "knowledge");
  const createDocument = useCreateIndividualDocument();
  const updateDocument = useUpdateIndividualDocument();
  const deleteDocument = useDeleteIndividualDocument();
  const ingestDocument = useIngestIndividualDocument();
  const ingestFile = useIngestIndividualFile();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(routeDocumentId);
  const [editor, setEditor] = useState({
    title: "",
    type: "",
    content: "",
  });
  const [quickNote, setQuickNote] = useState({
    title: "",
    type: "note",
    content: "",
  });
  const [quickNoteFeedback, setQuickNoteFeedback] = useState<string | null>(null);
  const [quickNoteError, setQuickNoteError] = useState<string | null>(null);
  const [uploadFeedback, setUploadFeedback] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [documentPendingDeletion, setDocumentPendingDeletion] =
    useState<Document | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [ingestFeedback, setIngestFeedback] = useState<string | null>(null);
  const [ingestError, setIngestError] = useState<string | null>(null);

  const filteredDocuments = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return documents;
    return documents.filter((document) =>
      [document.title, document.type, document.content]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [documents, search]);

  const selectedDocument = useMemo(
    () => filteredDocuments.find((item) => item.id === selectedId) || null,
    [filteredDocuments, selectedId],
  );

  const openDocument = useCallback(
    (documentId: string) => {
      setSelectedId(documentId);
      setSearch("");
      navigate(getDocumentRoute(documentId));
    },
    [navigate],
  );

  useEffect(() => {
    if (tab !== "library" || !routeDocumentId || selectedId === routeDocumentId) {
      return;
    }

    setSelectedId(routeDocumentId);
  }, [routeDocumentId, selectedId, tab]);

  useEffect(() => {
    if (tab !== "library" || isLoading) {
      return;
    }

    if (routeDocumentId) {
      const routeDocumentExists = documents.some(
        (item) => item.id === routeDocumentId,
      );

      if (!routeDocumentExists) {
        setSelectedId(null);
        navigate("/i/documents/library", { replace: true });
        return;
      }

      const routeDocumentVisible = filteredDocuments.some(
        (item) => item.id === routeDocumentId,
      );

      if (!routeDocumentVisible) {
        setSearch("");
        setSelectedId(routeDocumentId);
        return;
      }

      if (selectedId !== routeDocumentId) {
        setSelectedId(routeDocumentId);
      }
      return;
    }

    if (!filteredDocuments.length) {
      setSelectedId(null);
      return;
    }

    if (!selectedId || !filteredDocuments.some((item) => item.id === selectedId)) {
      setSelectedId(filteredDocuments[0].id);
    }
  }, [
    documents,
    filteredDocuments,
    isLoading,
    navigate,
    routeDocumentId,
    selectedId,
    tab,
  ]);

  useEffect(() => {
    if (selectedDocument) {
      setEditor({
        title: selectedDocument.title,
        type: selectedDocument.type || "",
        content: selectedDocument.content || "",
      });
    }
  }, [selectedDocument]);

  useEffect(() => {
    setIngestFeedback(null);
    setIngestError(null);
  }, [selectedDocument?.id]);

  const confirmDocumentDeletion = async () => {
    if (!documentPendingDeletion) {
      return;
    }

    setDeleteError(null);
    try {
      await deleteDocument.mutateAsync(documentPendingDeletion.id);
      if (selectedId === documentPendingDeletion.id) {
        setSelectedId(null);
        navigate("/i/documents/library", { replace: true });
      }
      setDocumentPendingDeletion(null);
    } catch (error) {
      setDeleteError(
        getErrorMessage(error, "We couldn't delete that document. Try again."),
      );
    }
  };

  const ingestSelectedDocument = async () => {
    if (!selectedDocument) {
      return;
    }

    const hasUnsavedChanges =
      editor.title !== selectedDocument.title ||
      editor.type !== (selectedDocument.type || "") ||
      editor.content !== (selectedDocument.content || "");

    setIngestFeedback(null);
    setIngestError(null);

    if (hasUnsavedChanges) {
      setIngestError(
        "Save changes before indexing so the AI knowledge base uses the current document version.",
      );
      return;
    }

    if (!selectedDocument.content?.trim()) {
      setIngestError("Add document content before indexing it for AI knowledge.");
      return;
    }

    try {
      const result = await ingestDocument.mutateAsync({
        id: selectedDocument.id,
      });
      setIngestFeedback(
        `Indexed "${result.title}" for AI knowledge with ${result.chunkCount} chunks and ${result.embeddedCount} embedded chunks.`,
      );
    } catch (error) {
      setIngestError(
        getErrorMessage(error, "We couldn't index this document. Try again."),
      );
    }
  };

  if (tab === "knowledge") {
    return (
      <KnowledgeVaultView
        data={knowledgeVault.data}
        isLoading={knowledgeVault.isLoading}
        isError={knowledgeVault.isError}
        isFetching={knowledgeVault.isFetching}
        onRefresh={() => void knowledgeVault.refetch()}
        onNavigate={navigate}
      />
    );
  }

  if (tab === "uploads") {
    return (
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.05fr,0.95fr]">
          <SectionCard>
            <SectionHeader
              title="Create a Quick Note"
              subtitle="Save structured text directly into your personal library."
            />

            <form
              className="space-y-4"
              onSubmit={async (event) => {
                event.preventDefault();
                setQuickNoteFeedback(null);
                setQuickNoteError(null);

                try {
                  await createDocument.mutateAsync(quickNote);
                  setQuickNote({ title: "", type: "note", content: "" });
                  setQuickNoteFeedback(
                    "Note saved. It will appear in your library right away.",
                  );
                } catch (error) {
                  setQuickNoteError(
                    getErrorMessage(error, "We couldn't save your note. Try again."),
                  );
                }
              }}
            >
              {quickNoteError ? (
                <p
                  role="alert"
                  data-testid="individual-quick-note-feedback"
                  className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
                >
                  {quickNoteError}
                </p>
              ) : null}
              {quickNoteFeedback ? (
                <p
                  role="status"
                  data-testid="individual-quick-note-feedback"
                  className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700"
                >
                  {quickNoteFeedback}
                </p>
              ) : null}
              <label className="block">
                <span className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-500">
                  Title
                </span>
                <input
                  data-testid="individual-quick-note-title"
                  required
                  value={quickNote.title}
                  onChange={(event) =>
                    setQuickNote((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
                  placeholder="My personal checklist"
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-500">
                  Type
                </span>
                <input
                  value={quickNote.type}
                  onChange={(event) =>
                    setQuickNote((current) => ({
                      ...current,
                      type: event.target.value,
                    }))
                  }
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
                  placeholder="note"
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-500">
                  Content
                </span>
                <textarea
                  data-testid="individual-quick-note-content"
                  required
                  value={quickNote.content}
                  onChange={(event) =>
                    setQuickNote((current) => ({
                      ...current,
                      content: event.target.value,
                    }))
                  }
                  className="min-h-40 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
                  placeholder="Write the note you want to keep in your workspace."
                />
              </label>

              <div className="flex justify-end">
                <button
                  data-testid="individual-quick-note-submit"
                  type="submit"
                  disabled={createDocument.isPending}
                  className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  {createDocument.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save note
                </button>
              </div>
            </form>
          </SectionCard>

          <SectionCard>
            <SectionHeader
              title="Upload to AI Knowledge"
              subtitle="Send a PDF, DOCX, TXT, CSV, or Markdown file into the knowledge base used by your assistant."
            />

            <input
              data-testid="individual-upload-input"
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.doc,.docx,.txt,.csv,.md"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;

                setUploadFeedback(null);
                setUploadError(null);

                const formData = new FormData();
                formData.append("file", file);
                formData.append("title", file.name.replace(/\.[^.]+$/, ""));
                formData.append("type", "knowledge");
                try {
                  const result = await ingestFile.mutateAsync(formData);
                  setUploadFeedback(
                    `Uploaded "${result.title}" to your knowledge base.`,
                  );
                } catch (error) {
                  setUploadError(
                    getErrorMessage(
                      error,
                      "We couldn't upload that file. Try another file or retry.",
                    ),
                  );
                } finally {
                  event.target.value = "";
                }
              }}
            />

            <div className="rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/70 p-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-indigo-600 shadow-sm">
                {ingestFile.isPending ? (
                  <Loader2 className="h-6 w-6 animate-spin" />
                ) : (
                  <Upload className="h-6 w-6" />
                )}
              </div>
              <h3 className="mt-4 text-lg font-black tracking-tight text-slate-900">
                Upload a knowledge file
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Your file will be extracted, chunked, and indexed for AI answers.
              </p>
              {uploadError ? (
                <p
                  role="alert"
                  data-testid="individual-upload-feedback"
                  className="mt-4 rounded-2xl border border-rose-200 bg-white px-4 py-3 text-sm font-medium text-rose-700"
                >
                  {uploadError}
                </p>
              ) : null}
              {uploadFeedback ? (
                <p
                  role="status"
                  data-testid="individual-upload-feedback"
                  className="mt-4 rounded-2xl border border-emerald-200 bg-white px-4 py-3 text-sm font-medium text-emerald-700"
                >
                  {uploadFeedback}
                </p>
              ) : null}
              <button
                data-testid="individual-upload-trigger"
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={ingestFile.isPending}
                className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
              >
                <FileUp className="h-4 w-4" />
                Choose file
              </button>
            </div>

            <div className="mt-6">
              <h3 className="text-sm font-black uppercase tracking-[0.16em] text-slate-500">
                Recent knowledge files
              </h3>
              <div data-testid="individual-knowledge-list" className="mt-3 space-y-3">
                {knowledgeDocsLoading ? (
                  <div className="flex items-center gap-2 rounded-2xl border border-slate-100 bg-slate-50/80 px-4 py-3 text-sm font-semibold text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                    Loading recent knowledge files...
                  </div>
                ) : knowledgeDocsError ? (
                  <EmptyState
                    title="Couldn't load recent knowledge files"
                    description="The knowledge document endpoint did not return a usable list. Retry before treating this account as empty."
                    action={
                      <DocumentsRetryButton
                        label="Retry files"
                        isBusy={knowledgeDocsFetching}
                        onClick={() => {
                          void refetchKnowledgeDocs();
                        }}
                      />
                    }
                  />
                ) : knowledgeDocs.length === 0 ? (
                  <EmptyState
                    title="No knowledge files yet"
                    description="Upload a document and your AI assistant will start using it."
                  />
                ) : (
                  knowledgeDocs.slice(0, 5).map((document: IndividualKnowledgeDocument) => (
                    <div
                      key={document.id}
                      className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {document.title}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {document.type || "document"}
                          </p>
                        </div>
                        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                          {formatDateTime(document.created_at)}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </SectionCard>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
      <SectionCard>
        <SectionHeader
          title="Document Library"
          subtitle="Browse, review, update, and remove the notes and files stored in your workspace."
        />

        <div className="relative mb-5">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full rounded-2xl border border-slate-200 py-3 pe-4 ps-10 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
            placeholder="Search your document library"
          />
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
          </div>
        ) : isError ? (
          <EmptyState
            title="Couldn't load the library"
            description="The document library endpoint did not return a usable list. Retry before editing or deleting documents."
            action={
              <DocumentsRetryButton
                label="Retry library"
                isBusy={libraryFetching}
                onClick={() => {
                  void refetchLibraryDocuments();
                }}
              />
            }
          />
        ) : filteredDocuments.length === 0 ? (
          <EmptyState
            title="No library items yet"
            description="Create a quick note or upload a file from the Uploads tab to start building your workspace library."
          />
        ) : (
          <div
            data-testid="individual-library-list"
            className="grid grid-cols-1 gap-5 lg:grid-cols-[320px,1fr]"
          >
            {deleteError ? (
              <p
                role="alert"
                className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 lg:col-span-2"
              >
                {deleteError}
              </p>
            ) : null}
            <div className="space-y-3">
              {filteredDocuments.map((document) => (
                <button
                  key={document.id}
                  type="button"
                  onClick={() => openDocument(document.id)}
                  className={`w-full rounded-2xl border p-4 text-start transition ${
                    document.id === selectedId
                      ? "border-indigo-200 bg-indigo-50/80 shadow-sm"
                      : "border-slate-100 bg-slate-50/70 hover:border-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {document.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {document.type || "document"}
                      </p>
                    </div>
                    <StatusPill label={document.status} tone="slate" />
                  </div>
                  <p className="mt-3 text-xs text-slate-400">
                    Updated {formatDateTime(document.updated_at)}
                  </p>
                </button>
              ))}
            </div>

            {selectedDocument ? (
              <DocumentEditor
                document={selectedDocument}
                editor={editor}
                onChange={setEditor}
                onSave={async () => {
                  await updateDocument.mutateAsync({
                    id: selectedDocument.id,
                    title: editor.title,
                    type: editor.type || undefined,
                    content: editor.content,
                  });
                }}
                onDelete={() => {
                  setDeleteError(null);
                  setDocumentPendingDeletion(selectedDocument);
                }}
                onIngest={ingestSelectedDocument}
                saving={updateDocument.isPending}
                deleting={deleteDocument.isPending}
                ingesting={ingestDocument.isPending}
                ingestFeedback={ingestFeedback}
                ingestError={ingestError}
              />
            ) : null}
          </div>
        )}
      </SectionCard>
      <ConfirmModal
        isOpen={Boolean(documentPendingDeletion)}
        title="Delete document"
        message={`Delete "${
          documentPendingDeletion?.title ?? "this document"
        }" from your workspace library? Any indexed chunks and stored summaries for this document will also be removed. This cannot be undone.`}
        confirmLabel="Delete document"
        loading={deleteDocument.isPending}
        onCancel={() => setDocumentPendingDeletion(null)}
        onConfirm={() => {
          void confirmDocumentDeletion();
        }}
      />
    </div>
  );
}

function KnowledgeVaultView({
  data,
  isLoading,
  isError,
  isFetching,
  onRefresh,
  onNavigate,
}: {
  data: IndividualKnowledgeVaultData | undefined;
  isLoading: boolean;
  isError: boolean;
  isFetching: boolean;
  onRefresh: () => void;
  onNavigate: (path: string) => void;
}) {
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
        <SectionCard>
          <SectionHeader
            title={t(
              "individual.documents.knowledge.loading_title",
              "Loading knowledge vault",
            )}
            subtitle={t(
              "individual.documents.knowledge.loading_subtitle",
              "Reading your stored documents, training rows, and knowledge signals.",
            )}
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            {["documents", "chunks", "sources", "graph"].map((item) => (
              <div
                key={item}
                className="h-32 animate-pulse rounded-2xl border border-slate-100 bg-slate-100"
              />
            ))}
          </div>
        </SectionCard>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
        <SectionCard>
          <EmptyState
            title={t(
              "individual.documents.knowledge.error_title",
              "Couldn't load the knowledge vault",
            )}
            description={t(
              "individual.documents.knowledge.error_description",
              "Refresh the data to try again. No local fallback is shown because this view only reports stored backend state.",
            )}
            action={
              <button
                type="button"
                onClick={onRefresh}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-indigo-700"
              >
                <RefreshCw className="h-4 w-4" />
                {t("common.retry", "Retry")}
              </button>
            }
          />
        </SectionCard>
      </div>
    );
  }

  const hasStoredKnowledge =
    data.documents.length > 0 ||
    data.training_sources.length > 0 ||
    data.entities.length > 0 ||
    data.recent_searches.length > 0;

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
      <SectionCard>
        <SectionHeader
          title={t("individual.documents.knowledge.title", "Knowledge Vault")}
          subtitle={t(
            "individual.documents.knowledge.subtitle",
            "A read-only map of the documents, chunks, summaries, training sources, and search signals stored for your Individual workspace.",
          )}
          action={
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={onRefresh}
                disabled={isFetching}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-black text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
                />
                {t("individual.documents.knowledge.refresh", "Refresh")}
              </button>
              <button
                type="button"
                onClick={() => onNavigate("/i/documents/uploads")}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 py-2.5 text-sm font-black text-white shadow-sm transition hover:bg-indigo-700"
              >
                <Upload className="h-4 w-4" />
                {t("individual.documents.knowledge.add_context", "Add context")}
              </button>
            </div>
          }
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            icon={FileSearch}
            label={t("individual.documents.knowledge.documents", "Documents")}
            value={formatInteger(data.overview.documents_total)}
            hint={t(
              "individual.documents.knowledge.documents_hint",
              "Total documents stored for this account",
            )}
            tone="indigo"
          />
          <MetricCard
            icon={Database}
            label={t("individual.documents.knowledge.chunks", "Chunks")}
            value={formatInteger(data.overview.chunks_total)}
            hint={t(
              "individual.documents.knowledge.chunks_hint",
              "Indexed text chunks in the vector pipeline",
            )}
            tone="emerald"
          />
          <MetricCard
            icon={Sparkles}
            label={t("individual.documents.knowledge.embedded", "Embedded")}
            value={`${data.overview.embedding_coverage}%`}
            hint={`${formatInteger(data.overview.embedded_chunks)} ${t(
              "individual.documents.knowledge.embedded_hint",
              "chunks have embeddings",
            )}`}
            tone="sky"
          />
          <MetricCard
            icon={Network}
            label={t("individual.documents.knowledge.graph", "Graph")}
            value={formatInteger(data.overview.entities_total)}
            hint={`${formatInteger(data.overview.relations_total)} ${t(
              "individual.documents.knowledge.graph_hint",
              "stored entity relations",
            )}`}
            tone="amber"
          />
        </div>
      </SectionCard>

      {!hasStoredKnowledge ? (
        <EmptyState
          title={t(
            "individual.documents.knowledge.empty_title",
            "No knowledge rows are stored yet",
          )}
          description={t(
            "individual.documents.knowledge.empty_description",
            "Upload a file, create a note, or add a training source. This vault will populate after those real backend rows exist.",
          )}
          action={
            <div className="flex flex-col justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => onNavigate("/i/documents/uploads")}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-indigo-700"
              >
                <Upload className="h-4 w-4" />
                {t("individual.documents.knowledge.upload_file", "Upload file")}
              </button>
              <button
                type="button"
                onClick={() => onNavigate("/i/assistant/knowledge")}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-black text-slate-700 shadow-sm transition hover:bg-slate-50"
              >
                <Brain className="h-4 w-4" />
                {t(
                  "individual.documents.knowledge.open_training",
                  "Open training",
                )}
              </button>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.1fr,0.9fr]">
          <KnowledgeVaultDocuments data={data} onNavigate={onNavigate} />
          <div className="space-y-5">
            <KnowledgeVaultTraining data={data} onNavigate={onNavigate} />
            <KnowledgeVaultSignals data={data} onNavigate={onNavigate} />
          </div>
        </div>
      )}
    </div>
  );
}

function KnowledgeVaultDocuments({
  data,
  onNavigate,
}: {
  data: IndividualKnowledgeVaultData;
  onNavigate: (path: string) => void;
}) {
  const { t } = useTranslation();
  const summaries = data.documents.filter((document) => document.summary);

  return (
    <SectionCard>
      <SectionHeader
        title={t(
          "individual.documents.knowledge.latest_documents",
          "Latest documents",
        )}
        subtitle={t(
          "individual.documents.knowledge.latest_documents_subtitle",
          "Recent stored documents with chunk and summary coverage.",
        )}
        action={
          <button
            type="button"
            onClick={() => onNavigate("/i/documents/library")}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-black text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <FileSearch className="h-4 w-4" />
            {t("individual.documents.knowledge.open_library", "Open library")}
          </button>
        }
      />

      {data.documents.length === 0 ? (
        <EmptyState
          title={t(
            "individual.documents.knowledge.no_documents",
            "No documents found",
          )}
          description={t(
            "individual.documents.knowledge.no_documents_description",
            "Create a note or upload a file before the vault can report document coverage.",
          )}
        />
      ) : (
        <div className="space-y-3">
          {data.documents.map((document) => (
            <div
              key={document.id}
              className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm font-black text-slate-900">
                    {document.title}
                  </p>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                    {document.type || t("common.document", "document")}
                  </p>
                </div>
                <StatusPill
                  label={document.status}
                  tone={getVaultStatusTone(document.status)}
                />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
                <KnowledgeMeta
                  label={t("individual.documents.knowledge.chunk_count", "Chunks")}
                  value={formatInteger(document.chunk_count)}
                />
                <KnowledgeMeta
                  label={t(
                    "individual.documents.knowledge.embedded_count",
                    "Embedded",
                  )}
                  value={formatInteger(document.embedded_chunks)}
                />
                <KnowledgeMeta
                  label={t(
                    "individual.documents.knowledge.summary_status",
                    "Summary",
                  )}
                  value={
                    document.summary_id
                      ? t("individual.documents.knowledge.available", "Available")
                      : t("individual.documents.knowledge.not_stored", "Not stored")
                  }
                />
                <KnowledgeMeta
                  label={t("individual.documents.knowledge.updated", "Updated")}
                  value={formatDateTime(document.updated_at)}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-5">
        <h3 className="text-sm font-black uppercase tracking-[0.16em] text-slate-500">
          {t("individual.documents.knowledge.stored_summaries", "Stored summaries")}
        </h3>
        {summaries.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-slate-100 bg-slate-50/80 px-4 py-3 text-sm text-slate-500">
            {t(
              "individual.documents.knowledge.no_summaries",
              "No document summaries are stored for this account yet.",
            )}
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {summaries.slice(0, 4).map((document) => (
              <div
                key={document.summary_id || document.id}
                className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4"
              >
                <p className="text-sm font-black text-slate-900">
                  {document.title}
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {document.summary}
                </p>
                {document.key_topics ? (
                  <p className="mt-3 text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">
                    {document.key_topics}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </SectionCard>
  );
}

function KnowledgeVaultTraining({
  data,
  onNavigate,
}: {
  data: IndividualKnowledgeVaultData;
  onNavigate: (path: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <SectionCard>
      <SectionHeader
        title={t("individual.documents.knowledge.training", "Training")}
        subtitle={t(
          "individual.documents.knowledge.training_subtitle",
          "Manual sources and recent embedding jobs already stored by the assistant module.",
        )}
        action={
          <button
            type="button"
            onClick={() => onNavigate("/i/assistant/knowledge")}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-black text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <Brain className="h-4 w-4" />
            {t("individual.documents.knowledge.manage", "Manage")}
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-3">
        <KnowledgeMeta
          label={t("individual.documents.knowledge.sources", "Sources")}
          value={formatInteger(data.overview.training_sources_total)}
        />
        <KnowledgeMeta
          label={t(
            "individual.documents.knowledge.embedded_sources",
            "Embedded sources",
          )}
          value={formatInteger(data.overview.training_sources_embedded)}
        />
        <KnowledgeMeta
          label={t("individual.documents.knowledge.jobs", "Jobs")}
          value={formatInteger(data.overview.training_jobs_total)}
        />
        <KnowledgeMeta
          label={t("individual.documents.knowledge.running", "Running")}
          value={formatInteger(data.overview.training_jobs_processing)}
        />
      </div>

      <div className="mt-5 space-y-3">
        {data.training_sources.length === 0 ? (
          <EmptyState
            title={t(
              "individual.documents.knowledge.no_sources",
              "No training sources",
            )}
            description={t(
              "individual.documents.knowledge.no_sources_description",
              "Training sources will appear after you add text or Q&A entries from the assistant Knowledge tab.",
            )}
          />
        ) : (
          data.training_sources.map((source) => (
            <div
              key={source.id}
              className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-black text-slate-900">
                    {source.title}
                  </p>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                    {source.source_type}
                  </p>
                </div>
                <StatusPill
                  label={source.status}
                  tone={getVaultStatusTone(source.status)}
                />
              </div>
              <p className="mt-3 text-xs text-slate-500">
                {formatInteger(source.chunk_count)}{" "}
                {t("individual.documents.knowledge.source_chunks", "chunks")} -{" "}
                {source.embedded
                  ? t("individual.documents.knowledge.embedded_yes", "embedded")
                  : t(
                      "individual.documents.knowledge.embedded_no",
                      "not embedded",
                    )}
              </p>
            </div>
          ))
        )}
      </div>

      {data.training_jobs.length > 0 ? (
        <div className="mt-5 space-y-3">
          <h3 className="text-sm font-black uppercase tracking-[0.16em] text-slate-500">
            {t("individual.documents.knowledge.recent_jobs", "Recent jobs")}
          </h3>
          {data.training_jobs.map((job) => (
            <div
              key={job.id}
              className="rounded-2xl border border-slate-100 bg-white p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <StatusPill
                  label={job.status}
                  tone={getVaultStatusTone(job.status)}
                />
                <span className="text-xs font-semibold text-slate-400">
                  {formatDateTime(job.created_at)}
                </span>
              </div>
              <p className="mt-3 text-sm text-slate-600">
                {formatInteger(job.processed_docs)}/
                {formatInteger(job.total_docs)}{" "}
                {t("individual.documents.knowledge.docs_processed", "docs")} -{" "}
                {formatInteger(job.embedded_chunks)}/
                {formatInteger(job.total_chunks)}{" "}
                {t("individual.documents.knowledge.chunks_embedded", "chunks")}
              </p>
              {job.error_message ? (
                <p className="mt-2 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  {job.error_message}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </SectionCard>
  );
}

function KnowledgeVaultSignals({
  data,
  onNavigate,
}: {
  data: IndividualKnowledgeVaultData;
  onNavigate: (path: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <SectionCard>
      <SectionHeader
        title={t("individual.documents.knowledge.signals", "Signals")}
        subtitle={t(
          "individual.documents.knowledge.signals_subtitle",
          "Entities and recent searches produced by the existing knowledge pipeline.",
        )}
        action={
          <button
            type="button"
            onClick={() => onNavigate("/i/assistant/chat")}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-black text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <Sparkles className="h-4 w-4" />
            {t("individual.documents.knowledge.ask_ai", "Ask AI")}
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-3">
        <KnowledgeMeta
          label={t("individual.documents.knowledge.entities", "Entities")}
          value={formatInteger(data.overview.entities_total)}
        />
        <KnowledgeMeta
          label={t("individual.documents.knowledge.relations", "Relations")}
          value={formatInteger(data.overview.relations_total)}
        />
        <KnowledgeMeta
          label={t("individual.documents.knowledge.searches", "Searches")}
          value={formatInteger(data.overview.searches_total)}
        />
        <KnowledgeMeta
          label={t("individual.documents.knowledge.generated", "Generated")}
          value={formatDateTime(data.generated_at)}
        />
      </div>

      <div className="mt-5 space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-black uppercase tracking-[0.16em] text-slate-500">
          <Network className="h-4 w-4" />
          {t("individual.documents.knowledge.top_entities", "Top entities")}
        </h3>
        {data.entities.length === 0 ? (
          <p className="rounded-2xl border border-slate-100 bg-slate-50/80 px-4 py-3 text-sm text-slate-500">
            {t(
              "individual.documents.knowledge.no_entities",
              "No entities are stored yet.",
            )}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {data.entities.map((entity) => (
              <div
                key={entity.id}
                className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4"
              >
                <p className="truncate text-sm font-black text-slate-900">
                  {entity.name}
                </p>
                <p className="mt-1 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                  {entity.entity_type}
                </p>
                <p className="mt-2 text-sm text-slate-600">
                  {formatInteger(entity.mentions)}{" "}
                  {t("individual.documents.knowledge.mentions", "mentions")}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-5 space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-black uppercase tracking-[0.16em] text-slate-500">
          <BarChart2 className="h-4 w-4" />
          {t("individual.documents.knowledge.recent_searches", "Recent searches")}
        </h3>
        {data.recent_searches.length === 0 ? (
          <p className="rounded-2xl border border-slate-100 bg-slate-50/80 px-4 py-3 text-sm text-slate-500">
            {t(
              "individual.documents.knowledge.no_searches",
              "No search analytics rows are stored yet.",
            )}
          </p>
        ) : (
          <div className="space-y-3">
            {data.recent_searches.map((search) => (
              <div
                key={search.id}
                className="rounded-2xl border border-slate-100 bg-white p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 truncate text-sm font-black text-slate-900">
                    {search.query}
                  </p>
                  <span className="shrink-0 text-xs font-semibold text-slate-400">
                    {formatSearchScore(search.top_score)}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {formatInteger(search.results_count)}{" "}
                  {t("individual.documents.knowledge.results", "results")} -{" "}
                  {search.search_method ||
                    t("individual.documents.knowledge.no_method", "no method")}{" "}
                  - {search.response_time_ms ?? 0}ms
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </SectionCard>
  );
}

function KnowledgeMeta({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white px-4 py-3 shadow-sm">
      <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">
        {label}
      </p>
      <p className="mt-1 break-words text-sm font-black text-slate-900">
        {value}
      </p>
    </div>
  );
}

const formatInteger = (value: number) => value.toLocaleString();

const formatSearchScore = (value: number | null) => {
  if (value === null) {
    return "-";
  }

  return value <= 1 ? `${Math.round(value * 100)}%` : value.toFixed(2);
};

const getVaultStatusTone = (status: string): PillTone => {
  const normalized = status.toLowerCase();
  if (normalized === "active" || normalized === "completed") {
    return "emerald";
  }
  if (normalized === "pending" || normalized === "processing") {
    return "amber";
  }
  if (normalized === "failed" || normalized === "archived") {
    return "rose";
  }

  return "slate";
};

function DocumentEditor({
  document,
  editor,
  onChange,
  onSave,
  onDelete,
  onIngest,
  saving,
  deleting,
  ingesting,
  ingestFeedback,
  ingestError,
}: {
  document: Document;
  editor: { title: string; type: string; content: string };
  onChange: (value: { title: string; type: string; content: string }) => void;
  onSave: () => Promise<void>;
  onDelete: () => void;
  onIngest: () => Promise<void>;
  saving: boolean;
  deleting: boolean;
  ingesting: boolean;
  ingestFeedback: string | null;
  ingestError: string | null;
}) {
  const hasUnsavedChanges =
    editor.title !== document.title ||
    editor.type !== (document.type || "") ||
    editor.content !== (document.content || "");
  const canIngestSavedDocument = Boolean(document.content?.trim());

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-lg font-black tracking-tight text-slate-900">
            Edit document
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Last updated {formatDateTime(document.updated_at)}
          </p>
        </div>
        <StatusPill label={document.status} tone="slate" />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4">
        <label className="block">
          <span className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-500">
            Title
          </span>
          <input
            value={editor.title}
            onChange={(event) =>
              onChange({ ...editor, title: event.target.value })
            }
            className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-500">
            Type
          </span>
          <input
            value={editor.type}
            onChange={(event) =>
              onChange({ ...editor, type: event.target.value })
            }
            className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-xs font-black uppercase tracking-[0.16em] text-slate-500">
            Content
          </span>
          <textarea
            value={editor.content}
            onChange={(event) =>
              onChange({ ...editor, content: event.target.value })
            }
            className="min-h-56 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
          />
        </label>

        {ingestError ? (
          <p
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"
          >
            {ingestError}
          </p>
        ) : null}
        {ingestFeedback ? (
          <p
            role="status"
            className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700"
          >
            {ingestFeedback}
          </p>
        ) : null}
        {hasUnsavedChanges ? (
          <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
            Save your changes before indexing this document for AI knowledge.
          </p>
        ) : !canIngestSavedDocument ? (
          <p className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-600">
            Add document content before indexing this record for AI knowledge.
          </p>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => void onIngest()}
            disabled={
              ingesting ||
              saving ||
              deleting ||
              hasUnsavedChanges ||
              !canIngestSavedDocument
            }
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-indigo-200 bg-indigo-50 px-5 py-3 text-sm font-black text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {ingesting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Brain className="h-4 w-4" />
            )}
            {ingesting ? "Indexing" : "Index for AI"}
          </button>
          <button
            type="button"
            onClick={() => void onDelete()}
            disabled={deleting}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3 text-sm font-black text-rose-600 transition hover:bg-rose-100 disabled:opacity-50"
          >
            {deleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            Delete
          </button>
          <button
            type="button"
            onClick={() => void onSave()}
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save changes
          </button>
        </div>
      </div>
    </div>
  );
}
