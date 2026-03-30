import {
  Download,
  ExternalLink,
  FileCheck,
  FileImage,
  FileText,
  FileVideo,
  FolderOpen,
  Upload,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { useDocuments } from "../../../../hooks/admin-school/useDocuments";

// â”€â”€ types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface DocumentRecord {
  id: string;
  title: string;
  type: string;
  created_at: string;
  file_path?: string;
  file_size?: number;
  description?: string;
}

// â”€â”€ helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const TYPE_CONFIG: Record<
  string,
  { icon: React.ReactNode; bg: string; text: string; accent: string }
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

function getTypeCfg(type: string) {
  const key = type?.toLowerCase() ?? "default";
  return TYPE_CONFIG[key] ?? TYPE_CONFIG.default;
}

function formatSize(bytes?: number): string {
  if (!bytes) return "";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}

// â”€â”€ document card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function ResourceCard({ doc }: { doc: DocumentRecord }) {
  const cfg = getTypeCfg(doc.type);
  return (
    <div
      className={`bg-white border border-gray-100 rounded-2xl p-5 hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 border-l-4 ${cfg.accent} overflow-hidden`}
    >
      <div className="flex items-start gap-3">
        {/* Icon */}
        <div
          className={`w-10 h-10 ${cfg.bg} ${cfg.text} rounded-xl flex items-center justify-center shrink-0`}
        >
          {cfg.icon}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-gray-900 truncate leading-snug">
            {doc.title}
          </p>
          <div className="flex items-center gap-2 mt-1">
            <span
              className={`text-xs font-medium uppercase tracking-wide px-2 py-0.5 rounded ${cfg.bg} ${cfg.text}`}
            >
              {doc.type || "file"}
            </span>
            {doc.file_size && (
              <span className="text-xs text-gray-400">
                {formatSize(doc.file_size)}
              </span>
            )}
            <span className="text-xs text-gray-400">
              {doc.created_at?.slice(0, 10)}
            </span>
          </div>
          {doc.description && (
            <p className="text-xs text-gray-500 mt-1.5 line-clamp-2">
              {doc.description}
            </p>
          )}
        </div>
      </div>

      {/* Bottom actions */}
      {doc.file_path && (
        <div className="flex gap-2 mt-4 pt-3 border-t border-gray-50">
          <a
            href={doc.file_path}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open
          </a>
          <a
            href={doc.file_path}
            download
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 rounded-xl text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Download
          </a>
        </div>
      )}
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

// â”€â”€ page â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const TYPE_FILTERS = ["all", "pdf", "doc", "video", "image", "other"];

export default function Resources() {
  const { data: documents, isLoading } = useDocuments();
  const docs = (documents as DocumentRecord[] | undefined) ?? [];

  const [typeFilter, setTypeFilter] = useState("all");
  const [search, setSearch] = useState("");

  const matchesType = (d: DocumentRecord) => {
    if (typeFilter === "all") return true;
    if (typeFilter === "other")
      return ![
        "pdf",
        "doc",
        "docx",
        "video",
        "mp4",
        "image",
        "jpg",
        "png",
      ].includes(d.type?.toLowerCase() ?? "");
    return d.type?.toLowerCase().startsWith(typeFilter);
  };

  const filtered = docs.filter(
    (d) =>
      matchesType(d) && d.title.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-500 rounded-xl flex items-center justify-center shadow-sm">
              <FileCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">Resources</h1>
              <p className="text-xs text-gray-400">
                {docs.length} file{docs.length !== 1 ? "s" : ""} uploaded
              </p>
            </div>
          </div>
          <button className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer shadow-sm">
            <Upload className="w-4 h-4" />
            Upload
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex flex-col md:flex-row gap-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search resources…"
            className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
          />
          <div className="flex flex-wrap gap-2">
            {TYPE_FILTERS.map((f) => (
              <button
                key={f}
                onClick={() => setTypeFilter(f)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  typeFilter === f
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
            <FolderOpen className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500">
              {docs.length === 0
                ? "No resources uploaded yet"
                : "No matches found"}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              {docs.length === 0
                ? "Upload files to share with students"
                : "Try different search terms"}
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
    </motion.div>
  );
}
