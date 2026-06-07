import { isAxiosError } from "axios";
import {
  AlertTriangle,
  Download,
  ExternalLink,
  FileCheck,
  FileImage,
  FileText,
  FileVideo,
  FolderOpen,
  Loader2,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useState, type FormEvent, type ReactNode } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type {
  DocumentCreatePayload,
  DocumentRecord,
} from "../../../../../shared/documents";
import { getSafeInternalOrHttpUrl } from "../../../../../shared/platform";
import {
  useCreateDocument,
  useDocuments,
} from "../../../../hooks/admin-school/useDocuments";

const TYPE_CONFIG: Record<
  string,
  { icon: ReactNode; bg: string; text: string; accent: string }
> = {
  pdf: {
    icon: <FileText className="w-5 h-5" />,
    bg: "bg-red-50",
    text: "text-red-600",
    accent: "border-l-red-400",
  },
  doc: {
    icon: <FileText className="w-5 h-5" />,
    bg: "bg-blue-50",
    text: "text-blue-600",
    accent: "border-l-blue-400",
  },
  docx: {
    icon: <FileText className="w-5 h-5" />,
    bg: "bg-blue-50",
    text: "text-blue-600",
    accent: "border-l-blue-400",
  },
  video: {
    icon: <FileVideo className="w-5 h-5" />,
    bg: "bg-purple-50",
    text: "text-purple-600",
    accent: "border-l-purple-400",
  },
  mp4: {
    icon: <FileVideo className="w-5 h-5" />,
    bg: "bg-purple-50",
    text: "text-purple-600",
    accent: "border-l-purple-400",
  },
  image: {
    icon: <FileImage className="w-5 h-5" />,
    bg: "bg-emerald-50",
    text: "text-emerald-600",
    accent: "border-l-emerald-400",
  },
  jpg: {
    icon: <FileImage className="w-5 h-5" />,
    bg: "bg-emerald-50",
    text: "text-emerald-600",
    accent: "border-l-emerald-400",
  },
  png: {
    icon: <FileImage className="w-5 h-5" />,
    bg: "bg-emerald-50",
    text: "text-emerald-600",
    accent: "border-l-emerald-400",
  },
  default: {
    icon: <FileCheck className="w-5 h-5" />,
    bg: "bg-gray-50",
    text: "text-gray-600",
    accent: "border-l-gray-300",
  },
};

const TYPE_FILTERS = ["all", "pdf", "doc", "video", "image", "other"] as const;

interface ResourceFormState {
  title: string;
  type: string;
  fileUrl: string;
  content: string;
}

const emptyResourceForm: ResourceFormState = {
  title: "",
  type: "resource",
  fileUrl: "",
  content: "",
};

function createEmptyResourceForm(): ResourceFormState {
  return { ...emptyResourceForm };
}

function getTypeCfg(type: string | null) {
  const key = type?.toLowerCase() ?? "default";
  return TYPE_CONFIG[key] ?? TYPE_CONFIG.default;
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value.slice(0, 10)
    : date.toLocaleDateString();
}

function buildResourcePayload(
  form: ResourceFormState,
  safeFileUrl: string | null,
): DocumentCreatePayload {
  const content = form.content.trim();
  const type = form.type.trim();
  return {
    title: form.title.trim(),
    type: type.length > 0 ? type : "resource",
    content: content.length > 0 ? content : undefined,
    file_url: safeFileUrl,
    status: "active",
  };
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

function ResourceCard({ doc }: { doc: DocumentRecord }) {
  const { t } = useTranslation();
  const cfg = getTypeCfg(doc.type);
  const safeFileUrl = getSafeInternalOrHttpUrl(doc.file_url);
  const fileUrlUnavailable = Boolean(doc.file_url && !safeFileUrl);

  return (
    <div
      className={`bg-white border border-gray-100 rounded-2xl p-5 hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 border-l-4 ${cfg.accent} overflow-hidden`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`w-10 h-10 ${cfg.bg} ${cfg.text} rounded-xl flex items-center justify-center shrink-0`}
        >
          {cfg.icon}
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-gray-900 truncate leading-snug">
            {doc.title}
          </p>
          <div className="flex items-center gap-2 mt-1">
            <span
              className={`text-xs font-medium uppercase tracking-wide px-2 py-0.5 rounded ${cfg.bg} ${cfg.text}`}
            >
              {doc.type || t("teacher.resources.file", "file")}
            </span>
            <span className="text-xs text-gray-400">
              {formatDate(doc.created_at)}
            </span>
          </div>
          {doc.content && (
            <p className="text-xs text-gray-500 mt-1.5 line-clamp-2">
              {doc.content}
            </p>
          )}
        </div>
      </div>

      {safeFileUrl ? (
        <div className="flex gap-2 mt-4 pt-3 border-t border-gray-50">
          <a
            href={safeFileUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="teacher-resource-open-link"
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            {t("teacher.resources.open", "Open")}
          </a>
          <a
            href={safeFileUrl}
            download
            data-testid="teacher-resource-download-link"
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 rounded-xl text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            {t("teacher.resources.download", "Download")}
          </a>
        </div>
      ) : fileUrlUnavailable ? (
        <div
          data-testid="teacher-resource-link-unavailable"
          className="flex items-center gap-1.5 mt-4 pt-3 border-t border-gray-50 text-xs font-semibold text-amber-700"
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          {t("teacher.resources.linkUnavailable", "Resource link unavailable")}
        </div>
      ) : null}
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-5 animate-pulse">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 bg-gray-100 rounded-xl shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-4 bg-gray-100 rounded w-2/3" />
          <div className="h-3 bg-gray-100 rounded w-1/3" />
        </div>
      </div>
    </div>
  );
}

export default function Resources() {
  const { t } = useTranslation();
  const {
    data: documents,
    isLoading,
    isError,
    refetch,
  } = useDocuments();
  const createResource = useCreateDocument();
  const docs = documents ?? [];

  const [typeFilter, setTypeFilter] = useState<(typeof TYPE_FILTERS)[number]>(
    "all",
  );
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<ResourceFormState>(createEmptyResourceForm);

  const matchesType = (document: DocumentRecord) => {
    const type = document.type?.toLowerCase() ?? "";
    if (typeFilter === "all") return true;
    if (typeFilter === "other") {
      return ![
        "pdf",
        "doc",
        "docx",
        "video",
        "mp4",
        "image",
        "jpg",
        "png",
      ].includes(type);
    }
    return type.startsWith(typeFilter);
  };

  const filtered = docs.filter((document) => {
    const query = search.trim().toLowerCase();
    if (!matchesType(document)) return false;
    if (!query) return true;
    return (
      document.title.toLowerCase().includes(query) ||
      (document.content ?? "").toLowerCase().includes(query)
    );
  });

  const closeCreate = (force = false) => {
    if (!force && createResource.isPending) return;
    setShowCreate(false);
    setForm(createEmptyResourceForm());
  };

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = form.title.trim();
    if (title.length < 2) {
      toast.error(
        t(
          "teacher.resources.titleRequired",
          "Title must be at least 2 characters",
        ),
      );
      return;
    }

    const trimmedFileUrl = form.fileUrl.trim();
    const safeFileUrl = getSafeInternalOrHttpUrl(trimmedFileUrl);
    if (trimmedFileUrl && !safeFileUrl) {
      toast.error(
        t(
          "teacher.resources.safeUrlRequired",
          "File URL must be an internal path or http(s) URL",
        ),
      );
      return;
    }

    try {
      await createResource.mutateAsync(buildResourcePayload(form, safeFileUrl));
      toast.success(t("teacher.resources.created", "Resource added"));
      closeCreate(true);
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          t("teacher.resources.createFailed", "Failed to add resource"),
        ),
      );
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-500 rounded-xl flex items-center justify-center shadow-sm">
              <FileCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                {t("teacher.resources.title", "Resources")}
              </h1>
              <p className="text-xs text-gray-400">
                {t("teacher.resources.count", "{{count}} file(s) available", {
                  count: docs.length,
                })}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" />
            {t("teacher.resources.add", "Add Resource")}
          </button>
        </div>

        <div className="flex flex-col md:flex-row gap-3">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("teacher.resources.search", "Search resources...")}
            className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
          />
          <div className="flex flex-wrap gap-2">
            {TYPE_FILTERS.map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setTypeFilter(filter)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  typeFilter === filter
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                {t(`teacher.resources.filters.${filter}`, filter)}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <SkeletonCard key={index} />
            ))}
          </div>
        ) : isError ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
            <AlertTriangle className="w-10 h-10 text-amber-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-700">
              {t("teacher.resources.errorTitle", "Resources unavailable")}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              {t(
                "teacher.resources.errorDescription",
                "The resource list could not be loaded.",
              )}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="inline-flex items-center gap-2 mt-4 px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {t("common.retry", "Retry")}
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
            <FolderOpen className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500">
              {docs.length === 0
                ? t("teacher.resources.empty", "No resources added yet")
                : t("teacher.resources.noMatches", "No matches found")}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              {docs.length === 0
                ? t(
                    "teacher.resources.emptyDescription",
                    "Add resources for your school workspace.",
                  )
                : t(
                    "teacher.resources.noMatchesDescription",
                    "Try different search terms.",
                  )}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((doc) => (
              <ResourceCard key={doc.id} doc={doc} />
            ))}
          </div>
        )}
      </div>

      {showCreate && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => closeCreate()}
        >
          <form
            onSubmit={handleCreate}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white shadow-xl"
          >
            <div className="flex items-center justify-between gap-3 p-5 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">
                {t("teacher.resources.addTitle", "Add Resource")}
              </h2>
              <button
                type="button"
                onClick={() => closeCreate()}
                disabled={createResource.isPending}
                aria-label={t("common.close", "Close")}
                className="p-2 rounded-xl text-gray-500 hover:bg-gray-100 disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  {t("teacher.resources.form.title", "Title")} *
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
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    {t("teacher.resources.form.type", "Type")}
                  </label>
                  <input
                    value={form.type}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        type: event.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    {t("teacher.resources.form.fileUrl", "File URL")}
                  </label>
                  <input
                    value={form.fileUrl}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        fileUrl: event.target.value,
                      }))
                    }
                    placeholder={t(
                      "teacher.resources.form.fileUrlPlaceholder",
                      "/uploads/documents/resource.pdf",
                    )}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  {t("teacher.resources.form.notes", "Notes")}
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
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 p-5 border-t border-gray-100">
              <button
                type="button"
                onClick={() => closeCreate()}
                disabled={createResource.isPending}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-100 disabled:opacity-50"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={createResource.isPending}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-600 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {createResource.isPending && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                {t("teacher.resources.save", "Save Resource")}
              </button>
            </div>
          </form>
        </div>
      )}
    </motion.div>
  );
}
