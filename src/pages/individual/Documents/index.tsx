import {
  FileUp,
  Loader2,
  Save,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ApiError, Document } from "../../../types";
import {
  useCreateIndividualDocument,
  useDeleteIndividualDocument,
  useIndividualKnowledgeDocuments,
  useIndividualLibraryDocuments,
  useIngestIndividualFile,
  useUpdateIndividualDocument,
} from "../../../hooks/individual";
import {
  EmptyState,
  formatDateTime,
  SectionCard,
  SectionHeader,
  StatusPill,
} from "../ui";

type DocumentsTab = "library" | "uploads";

const getErrorMessage = (error: unknown, fallback: string) => {
  const apiError = error as ApiError | undefined;
  return apiError?.response?.data?.message || apiError?.message || fallback;
};

const getTab = (): DocumentsTab => {
  const slug = window.location.pathname.split("/").filter(Boolean)[2];
  return slug === "uploads" ? "uploads" : "library";
};

export default function IndividualDocumentsPage() {
  const tab = getTab();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { data: documents = [], isLoading, isError } =
    useIndividualLibraryDocuments();
  const { data: knowledgeDocs = [] } = useIndividualKnowledgeDocuments();
  const createDocument = useCreateIndividualDocument();
  const updateDocument = useUpdateIndividualDocument();
  const deleteDocument = useDeleteIndividualDocument();
  const ingestFile = useIngestIndividualFile();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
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

  useEffect(() => {
    if (!filteredDocuments.length) {
      setSelectedId(null);
      return;
    }

    if (!selectedId || !filteredDocuments.some((item) => item.id === selectedId)) {
      setSelectedId(filteredDocuments[0].id);
    }
  }, [filteredDocuments, selectedId]);

  useEffect(() => {
    if (selectedDocument) {
      setEditor({
        title: selectedDocument.title,
        type: selectedDocument.type || "",
        content: selectedDocument.content || "",
      });
    }
  }, [selectedDocument]);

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
                {knowledgeDocs.slice(0, 5).map((document: Document) => (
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
                ))}
                {knowledgeDocs.length === 0 ? (
                  <EmptyState
                    title="No knowledge files yet"
                    description="Upload a document and your AI assistant will start using it."
                  />
                ) : null}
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
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full rounded-2xl border border-slate-200 px-10 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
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
            description="Refresh the page to try again."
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
            <div className="space-y-3">
              {filteredDocuments.map((document) => (
                <button
                  key={document.id}
                  type="button"
                  onClick={() => setSelectedId(document.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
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
                onDelete={async () => {
                  await deleteDocument.mutateAsync(selectedDocument.id);
                }}
                saving={updateDocument.isPending}
                deleting={deleteDocument.isPending}
              />
            ) : null}
          </div>
        )}
      </SectionCard>
    </div>
  );
}

function DocumentEditor({
  document,
  editor,
  onChange,
  onSave,
  onDelete,
  saving,
  deleting,
}: {
  document: Document;
  editor: { title: string; type: string; content: string };
  onChange: (value: { title: string; type: string; content: string }) => void;
  onSave: () => Promise<void>;
  onDelete: () => Promise<void>;
  saving: boolean;
  deleting: boolean;
}) {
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

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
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
