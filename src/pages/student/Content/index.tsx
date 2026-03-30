import {
  Clock,
  ExternalLink,
  FileText,
  FolderOpen,
  Link2,
  Play,
  Presentation,
} from "lucide-react";
import { motion } from "motion/react";
import { useLocation } from "react-router-dom";
import {
  useCourseContent,
  useRecentContent,
} from "../../../hooks/student/useStudentContent";

type ContentType = "video" | "pdf" | "slides" | "link" | "document";

const typeConfig: Record<
  ContentType,
  {
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
    badge: string;
    gradient: string;
    label: string;
  }
> = {
  video: {
    icon: Play,
    accent: "bg-red-500",
    badge: "bg-red-100 text-red-700",
    gradient: "from-red-50",
    label: "Video",
  },
  pdf: {
    icon: FileText,
    accent: "bg-orange-500",
    badge: "bg-orange-100 text-orange-700",
    gradient: "from-orange-50",
    label: "PDF",
  },
  slides: {
    icon: Presentation,
    accent: "bg-purple-500",
    badge: "bg-purple-100 text-purple-700",
    gradient: "from-purple-50",
    label: "Slides",
  },
  link: {
    icon: Link2,
    accent: "bg-sky-500",
    badge: "bg-sky-100 text-sky-700",
    gradient: "from-sky-50",
    label: "Link",
  },
  document: {
    icon: FileText,
    accent: "bg-emerald-500",
    badge: "bg-emerald-100 text-emerald-700",
    gradient: "from-emerald-50",
    label: "Document",
  },
};

interface ContentItem {
  id: string;
  title: string;
  content_type: ContentType;
  description?: string;
  file_url?: string;
  created_at: string;
}

function ContentCard({ item }: { item: ContentItem }) {
  const cfg = typeConfig[item.content_type] ?? typeConfig.document;
  const Icon = cfg.icon;
  return (
    <div
      className={`bg-linear-to-br ${cfg.gradient} to-white rounded-2xl border border-gray-100 overflow-hidden hover:shadow-md transition-all duration-200 group`}
    >
      <div className={`h-1 ${cfg.accent}`} />
      <div className="p-4 flex items-start gap-3">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${cfg.accent} shadow-sm`}
        >
          <Icon className="w-5 h-5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-sm text-gray-900 group-hover:text-gray-800">
                {item.title}
              </p>
              <span
                className={`inline-block text-[11px] px-2 py-0.5 rounded-full font-medium mt-1 ${cfg.badge}`}
              >
                {cfg.label}
              </span>
            </div>
            {item.file_url && (
              <a
                href={item.file_url}
                target="_blank"
                rel="noopener noreferrer"
                className={`shrink-0 p-1.5 rounded-lg hover:bg-white/80 transition-colors`}
              >
                <ExternalLink className="w-4 h-4 text-gray-400 group-hover:text-sky-500" />
              </a>
            )}
          </div>
          {item.description && (
            <p className="text-xs text-gray-500 mt-1.5 line-clamp-2">
              {item.description}
            </p>
          )}
          <p className="text-[11px] text-gray-400 mt-2">
            Added {new Date(item.created_at).toLocaleDateString()}
          </p>
        </div>
      </div>
    </div>
  );
}

// ── Browse View ───────────────────────────────────────────────────────────────

function BrowseView() {
  const { data: items = [], isLoading } = useCourseContent();

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-10 h-10 rounded-xl bg-sky-500 flex items-center justify-center shadow-sm">
          <FolderOpen className="w-5 h-5 text-white" />
        </div>
        <div>
          <h2 className="font-bold text-gray-900">Course Content Library</h2>
          <p className="text-xs text-gray-400">
            {items.length} items available
          </p>
        </div>
      </div>
      {items.length === 0 && (
        <div className="flex flex-col items-center py-20 text-gray-400 gap-3 bg-linear-to-br from-sky-50 to-white rounded-2xl border border-gray-100">
          <div className="w-14 h-14 rounded-2xl bg-sky-100 flex items-center justify-center">
            <FolderOpen className="w-7 h-7 text-sky-400" />
          </div>
          <p className="text-sm font-medium text-gray-500">
            No content available yet
          </p>
          <p className="text-xs text-gray-400">
            Course materials will appear here
          </p>
        </div>
      )}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
        {items.map((item) => (
          <ContentCard key={item.id} item={item as ContentItem} />
        ))}
      </div>
    </div>
  );
}

// ── Recent View ───────────────────────────────────────────────────────────────

function RecentView() {
  const { data: items = [], isLoading } = useRecentContent();

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-10 h-10 rounded-xl bg-violet-500 flex items-center justify-center shadow-sm">
          <Clock className="w-5 h-5 text-white" />
        </div>
        <div>
          <h2 className="font-bold text-gray-900">Recently Added Content</h2>
          <p className="text-xs text-gray-400">
            Latest materials from your courses
          </p>
        </div>
      </div>
      {items.length === 0 && (
        <div className="flex flex-col items-center py-20 text-gray-400 gap-3 bg-linear-to-br from-violet-50 to-white rounded-2xl border border-gray-100">
          <div className="w-14 h-14 rounded-2xl bg-violet-100 flex items-center justify-center">
            <Clock className="w-7 h-7 text-violet-400" />
          </div>
          <p className="text-sm font-medium text-gray-500">
            Nothing added recently
          </p>
          <p className="text-xs text-gray-400">New content will appear here</p>
        </div>
      )}
      <div className="flex flex-col gap-3">
        {items.map((item) => (
          <ContentCard key={item.id} item={item as ContentItem} />
        ))}
      </div>
    </div>
  );
}

// ── Entry point ───────────────────────────────────────────────────────────────

export default function StudentContent() {
  const location = useLocation();
  const sub = location.pathname.split("/").pop() ?? "browse";
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full"
    >
      {sub === "recent" ? <RecentView /> : <BrowseView />}
    </motion.div>
  );
}
