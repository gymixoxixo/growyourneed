import { useQueryClient } from "@tanstack/react-query";
import {
  Download,
  Bot,
  Brain,
  FileText,
  Link2,
  Loader2,
  MessageSquare,
  Paperclip,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Database,
  Cpu,
  Network,
  Layers,
  Eye,
  ChevronRight,
  Search,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Mic,
  TrendingUp,
  BarChart3,
  Target,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, useCallback, useId } from "react";
import ReactMarkdown from "react-markdown";
import { useLocation, useNavigate } from "react-router-dom";

import ConfirmModal from "../../../components/ConfirmModal";
import { useConciergeStream } from "../../../hooks/useConciergeStream";
import {
  useDeleteIndividualConversation,
  useExportIndividualConversation,
  useIndividualAIProvider,
  useIndividualAssistantFeedbackSummary,
  useIndividualConversationMessages,
  useIndividualConversations,
  useIndividualKnowledgeAnalytics,
  useIndividualKnowledgeEntities,
  useIndividualKnowledgeGraph,
  useCreateIndividualTrainingSource,
  useDeleteIndividualTrainingSource,
  useIndividualKnowledgeDocuments,
  useIndividualKnowledgeStats,
  useIndividualTrainingJobs,
  useIndividualTrainingJobStatus,
  useIndividualTrainingSources,
  useRenameIndividualConversation,
  useStartIndividualAIProvider,
  useSubmitIndividualAssistantFeedback,
  useStartIndividualTrainingJob,
  useUpdateIndividualTrainingSource,
} from "../../../hooks/individual";
import { invalidateIndividualAssistantConversationCaches } from "../../../hooks/individual/cache";
import type { IndividualAIProviderInfo } from "../../../hooks/individual";
import type {
  AssistantFeedbackRating,
  IndividualAssistantAttachment,
  IndividualAssistantCitation,
  IndividualAssistantConfidence,
  IndividualChatMessage,
  IndividualConversation,
  IndividualTrainingJob,
  IndividualTrainingSource,
  IndividualTrainingSourceStatus,
  IndividualTrainingSourceType,
  UpdateIndividualTrainingSourcePayload,
} from "../../../types/individual";
import { formatDateTime, formatRelativeTime } from "../ui";

// Types
type AssistantTab = "chat" | "knowledge";
type TrainingSourceCreateType = Extract<
  IndividualTrainingSourceType,
  "text" | "url" | "qa_pair"
>;

type KnowledgeDocument = {
  id: string;
  title: string;
  type?: string | null;
  created_at: string;
};

interface ChatUiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
  confidence?: IndividualAssistantConfidence | null;
  citations?: IndividualAssistantCitation[];
  searchMethod?: string | null;
  attachment?: IndividualAssistantAttachment | null;
}

interface StatusBadgeState {
  label: string;
  status: "default" | "success" | "warning" | "error" | "info" | "processing";
  pulse?: boolean;
}

interface AssistantQueryStatus {
  label: string;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  onRetry: () => void;
}

interface SourceEditForm {
  title: string;
  content: string;
  url: string;
  question: string;
  answer: string;
  status: IndividualTrainingSourceStatus;
}

interface SourceCreateForm {
  source_type: TrainingSourceCreateType;
  title: string;
  content: string;
  url: string;
  question: string;
  answer: string;
}

interface MutationErrorLike {
  response?: {
    data?: {
      message?: string;
    };
  };
  message?: string;
}

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
}

interface BrowserSpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly 0: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionResultList {
  readonly length: number;
  readonly [index: number]: BrowserSpeechRecognitionResult;
}

interface BrowserSpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: BrowserSpeechRecognitionResultList;
}

interface BrowserSpeechRecognitionErrorEvent extends Event {
  readonly error: string;
  readonly message?: string;
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface BrowserSpeechRecognitionConstructor {
  new (): BrowserSpeechRecognition;
}

interface SpeechRecognitionWindow extends Window {
  SpeechRecognition?: BrowserSpeechRecognitionConstructor;
  webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
}

// Constants
const initialAssistantMessage: ChatUiMessage = {
  id: "assistant-welcome",
  role: "assistant",
  content:
    "Welcome to your AI Workspace. I'm here to help you navigate your documents, analyze data, and answer questions about your personal knowledge base. What would you like to explore today?",
  created_at: new Date().toISOString(),
};

const assistantShellClass =
  "relative flex min-h-0 flex-1 flex-col overflow-hidden bg-gradient-to-br from-slate-50 via-white to-blue-50/30";

const assistantBackgroundPatternClass =
  "pointer-events-none absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAwIDEwIEwgNDAgMTAgTSAxMCAwIEwgMTAgNDAgTSAwIDIwIEwgNDAgMjAgTSAyMCAwIEwgMjAgNDAgTSAwIDMwIEwgNDAgMzAgTSAzMCAwIEwgMzAgNDAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2UyZThmMCIgc3Ryb2tlLXdpZHRoPSIxIiBvcGFjaXR5PSIwLjQiLz48L3BhdHRlcm4+PC9kZWZzPjxyZWN0IHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiIGZpbGw9InVybCgjZ3JpZCkiLz48L3N2Zz4=')] opacity-60";

// Utility Functions
const getTab = (pathname: string): AssistantTab => {
  const slug = pathname.split("/").filter(Boolean)[2];
  return slug === "knowledge" ? "knowledge" : "chat";
};

const getRouteConversationId = (pathname: string) => {
  const parts = pathname.split("/").filter(Boolean);
  return parts[0] === "i" &&
    parts[1] === "assistant" &&
    parts[2] === "chat" &&
    parts[3]
    ? parts[3]
    : null;
};

const getRouteTrainingSourceId = (pathname: string) => {
  const parts = pathname.split("/").filter(Boolean);
  if (
    parts[0] !== "i" ||
    parts[1] !== "assistant" ||
    parts[2] !== "knowledge" ||
    !parts[3] ||
    parts[3] === "jobs"
  ) {
    return null;
  }

  return parts[3];
};

const getRouteTrainingJobId = (pathname: string) => {
  const parts = pathname.split("/").filter(Boolean);
  return parts[0] === "i" &&
    parts[1] === "assistant" &&
    parts[2] === "knowledge" &&
    parts[3] === "jobs" &&
    parts[4]
    ? parts[4]
    : null;
};

const getConversationRoute = (conversationId: string) =>
  `/i/assistant/chat/${encodeURIComponent(conversationId)}`;

const getTrainingSourceRoute = (sourceId: string) =>
  `/i/assistant/knowledge/${encodeURIComponent(sourceId)}`;

const getTrainingJobRoute = (jobId: string) =>
  `/i/assistant/knowledge/jobs/${encodeURIComponent(jobId)}`;

const getTrainingJobBadgeState = (
  status: IndividualTrainingJob["status"],
): StatusBadgeState => {
  if (status === "completed") {
    return { label: status, status: "success" };
  }

  if (status === "failed") {
    return { label: status, status: "error" };
  }

  return {
    label: status,
    status: "processing",
    pulse: status === "processing" || status === "pending",
  };
};

const getTrainingJobProgressColor = (
  status: IndividualTrainingJob["status"],
) => {
  if (status === "completed") {
    return "emerald";
  }

  if (status === "failed") {
    return "rose";
  }

  return "blue";
};

const parseJson = <T,>(value?: string | null): T | null => {
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
};

const mapConversationMessages = (
  messages?: IndividualChatMessage[]
): ChatUiMessage[] =>
  messages && messages.length > 0
    ? messages.map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        created_at: message.created_at,
        confidence: parseJson<IndividualAssistantConfidence>(
          message.confidence_json
        ),
        citations:
          parseJson<IndividualAssistantCitation[]>(message.citations_json) ??
          [],
        searchMethod: message.search_method,
        attachment: parseJson<IndividualAssistantAttachment>(
          message.attachment_json
        ),
      }))
    : [initialAssistantMessage];

const getBrowserSpeechRecognition = () => {
  if (typeof window === "undefined") {
    return null;
  }

  const speechWindow = window as SpeechRecognitionWindow;
  return (
    speechWindow.SpeechRecognition ??
    speechWindow.webkitSpeechRecognition ??
    null
  );
};

const getProviderStatusBadge = (
  provider: IndividualAIProviderInfo | undefined,
  isStreaming: boolean,
  isStartingProvider: boolean
): StatusBadgeState => {
  if (isStreaming) {
    return { label: "Streaming", status: "processing", pulse: true };
  }

  if (isStartingProvider || provider?.providerStatus === "starting") {
    return { label: "Starting Ollama", status: "processing", pulse: true };
  }

  if (!provider) {
    return { label: "Checking", status: "processing", pulse: true };
  }

  switch (provider.providerStatus) {
    case "connected":
      return {
        label: provider.capabilities.chat ? "Connected" : "Unavailable",
        status: provider.capabilities.chat ? "success" : "warning",
      };
    case "missing_model":
      return { label: "Model missing", status: "warning" };
    case "missing_key":
      return { label: "Missing key", status: "warning" };
    case "offline":
      return { label: "Offline", status: "error" };
    default:
      return { label: "Starting Ollama", status: "processing", pulse: true };
  }
};

const buildSourceEditForm = (
  source: IndividualTrainingSource,
): SourceEditForm => ({
  title: source.title,
  content: source.content ?? "",
  url: source.url ?? "",
  question: source.question ?? "",
  answer: source.answer ?? "",
  status: source.status,
});

const createEmptySourceEditForm = (): SourceEditForm => ({
  title: "",
  content: "",
  url: "",
  question: "",
  answer: "",
  status: "active",
});

const getMutationErrorMessage = (error: unknown, fallback: string) => {
  if (typeof error === "object" && error !== null) {
    const candidate = error as MutationErrorLike;
    return candidate.response?.data?.message || candidate.message || fallback;
  }

  return fallback;
};

const getTrainingSourcePreview = (source: IndividualTrainingSource) => {
  if (source.source_type === "qa_pair") {
    return source.question
      ? `Q: ${source.question}${source.answer ? ` A: ${source.answer}` : ""}`
      : source.answer || "Q&A source";
  }

  if (source.source_type === "url") {
    return source.url || "URL source";
  }

  return source.content || "Text source";
};

const isTrainingSourceEditComplete = (
  source: IndividualTrainingSource | null,
  form: SourceEditForm,
) => {
  if (!source || form.title.trim().length < 2) {
    return false;
  }

  if (form.status === "archived") {
    return true;
  }

  if (source.source_type === "qa_pair") {
    return Boolean(form.question.trim() && form.answer.trim());
  }

  if (source.source_type === "url") {
    return Boolean(form.url.trim());
  }

  return Boolean(form.content.trim());
};

const buildTrainingSourceUpdatePayload = (
  source: IndividualTrainingSource,
  form: SourceEditForm,
): UpdateIndividualTrainingSourcePayload => {
  const base = {
    id: source.id,
    title: form.title.trim(),
    status: form.status,
  };

  if (source.source_type === "qa_pair") {
    return {
      ...base,
      question: form.question.trim(),
      answer: form.answer.trim(),
    };
  }

  if (source.source_type === "url") {
    const trimmedUrl = form.url.trim();
    if (form.status === "archived" && !trimmedUrl) {
      return base;
    }

    return {
      ...base,
      url: trimmedUrl,
    };
  }

  return {
    ...base,
    content: form.content.trim(),
  };
};

// ============================================================================
// SKEUOMORPHIC UI COMPONENTS
// ============================================================================

// Glass Card with realistic depth and shadows
const GlassCard = ({
  children,
  className = "",
  variant = "default",
  hover = true,
}: {
  children: React.ReactNode;
  className?: string;
  variant?: "default" | "elevated" | "inset" | "floating";
  hover?: boolean;
}) => {
  const variants = {
    default: `
      bg-gradient-to-br from-white via-white to-gray-50/80
      border border-gray-200/60
      shadow-[0_1px_3px_rgba(0,0,0,0.05),0_4px_12px_rgba(0,0,0,0.05),inset_0_1px_0_rgba(255,255,255,0.9)]
    `,
    elevated: `
      bg-gradient-to-br from-white via-white to-gray-50/50
      border border-gray-100
      shadow-[0_4px_6px_rgba(0,0,0,0.04),0_10px_24px_rgba(0,0,0,0.08),0_20px_48px_rgba(0,0,0,0.04),inset_0_1px_0_rgba(255,255,255,1)]
    `,
    inset: `
      bg-gradient-to-br from-gray-50 via-gray-50/80 to-gray-100/50
      border border-gray-200/40
      shadow-[inset_0_2px_4px_rgba(0,0,0,0.04),inset_0_1px_2px_rgba(0,0,0,0.06)]
    `,
    floating: `
      bg-gradient-to-br from-white via-white to-gray-50/30
      border border-white/80
      shadow-[0_8px_16px_rgba(0,0,0,0.06),0_20px_40px_rgba(0,0,0,0.08),0_40px_80px_rgba(0,0,0,0.04),inset_0_1px_0_rgba(255,255,255,1)]
    `,
  };

  return (
    <div
      className={`
        rounded-3xl backdrop-blur-sm transition-all duration-300
        ${variants[variant]}
        ${hover ? "hover:shadow-[0_8px_24px_rgba(0,0,0,0.08),0_16px_48px_rgba(0,0,0,0.06)] hover:-translate-y-0.5" : ""}
        ${className}
      `}
    >
      {children}
    </div>
  );
};

// Metric Card with 3D depth effect
const MetricCard3D = ({
  icon: Icon,
  label,
  value,
  hint,
  trend,
  trendValue,
  accentColor = "blue",
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  hint: string;
  trend?: "up" | "down" | "stable";
  trendValue?: string;
  accentColor?: "blue" | "emerald" | "amber" | "rose" | "violet" | "indigo";
}) => {
  const accents = {
    blue: {
      bg: "from-blue-500 to-blue-600",
      shadow: "shadow-blue-500/25",
      light: "bg-blue-50",
      text: "text-blue-600",
      border: "border-blue-100",
    },
    emerald: {
      bg: "from-emerald-500 to-emerald-600",
      shadow: "shadow-emerald-500/25",
      light: "bg-emerald-50",
      text: "text-emerald-600",
      border: "border-emerald-100",
    },
    amber: {
      bg: "from-amber-500 to-amber-600",
      shadow: "shadow-amber-500/25",
      light: "bg-amber-50",
      text: "text-amber-600",
      border: "border-amber-100",
    },
    rose: {
      bg: "from-rose-500 to-rose-600",
      shadow: "shadow-rose-500/25",
      light: "bg-rose-50",
      text: "text-rose-600",
      border: "border-rose-100",
    },
    violet: {
      bg: "from-violet-500 to-violet-600",
      shadow: "shadow-violet-500/25",
      light: "bg-violet-50",
      text: "text-violet-600",
      border: "border-violet-100",
    },
    indigo: {
      bg: "from-indigo-500 to-indigo-600",
      shadow: "shadow-indigo-500/25",
      light: "bg-indigo-50",
      text: "text-indigo-600",
      border: "border-indigo-100",
    },
  };

  const accent = accents[accentColor];

  return (
    <GlassCard variant="elevated" className="p-6">
      <div className="flex items-start justify-between">
        <div
          className={`
            flex h-14 w-14 items-center justify-center rounded-2xl
            bg-gradient-to-br ${accent.bg}
            shadow-lg ${accent.shadow}
            transform transition-transform hover:scale-105
          `}
        >
          <Icon className="h-7 w-7 text-white" strokeWidth={1.8} />
        </div>

        {trend && (
          <div
            className={`
              flex items-center gap-1.5 rounded-full px-3 py-1.5
              ${trend === "up" ? "bg-emerald-50 text-emerald-600" : ""}
              ${trend === "down" ? "bg-rose-50 text-rose-600" : ""}
              ${trend === "stable" ? "bg-gray-100 text-gray-600" : ""}
              shadow-sm border
              ${trend === "up" ? "border-emerald-100" : ""}
              ${trend === "down" ? "border-rose-100" : ""}
              ${trend === "stable" ? "border-gray-200" : ""}
            `}
          >
            <TrendingUp
              className={`h-3.5 w-3.5 ${trend === "down" ? "rotate-180" : ""} ${trend === "stable" ? "rotate-90" : ""}`}
            />
            <span className="text-xs font-semibold">{trendValue || (trend === "up" ? "+12%" : trend === "down" ? "-5%" : "0%")}</span>
          </div>
        )}
      </div>

      <div className="mt-5">
        <p className="text-sm font-medium text-gray-500 tracking-wide uppercase">
          {label}
        </p>
        <p className="mt-2 text-4xl font-bold tracking-tight text-gray-900">
          {value}
        </p>
        <p className="mt-2 text-sm text-gray-500">{hint}</p>
      </div>

      {/* Decorative accent line */}
      <div className={`mt-5 h-1 w-16 rounded-full bg-gradient-to-r ${accent.bg} opacity-60`} />
    </GlassCard>
  );
};

// Status Badge with depth
const StatusBadge = ({
  label,
  status = "default",
  pulse = false,
  size = "md",
}: {
  label: string;
  status?: "default" | "success" | "warning" | "error" | "info" | "processing";
  pulse?: boolean;
  size?: "sm" | "md" | "lg";
}) => {
  const statusStyles = {
    default: "bg-gray-100 text-gray-700 border-gray-200 shadow-gray-100",
    success: "bg-emerald-50 text-emerald-700 border-emerald-200 shadow-emerald-100",
    warning: "bg-amber-50 text-amber-700 border-amber-200 shadow-amber-100",
    error: "bg-rose-50 text-rose-700 border-rose-200 shadow-rose-100",
    info: "bg-blue-50 text-blue-700 border-blue-200 shadow-blue-100",
    processing: "bg-violet-50 text-violet-700 border-violet-200 shadow-violet-100",
  };

  const sizes = {
    sm: "px-2 py-0.5 text-[10px]",
    md: "px-3 py-1 text-xs",
    lg: "px-4 py-1.5 text-sm",
  };

  return (
    <span
      className={`
        inline-flex items-center gap-1.5 rounded-full border font-semibold
        shadow-sm transition-all
        ${statusStyles[status]}
        ${sizes[size]}
      `}
    >
      {pulse && (
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-40" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-current" />
        </span>
      )}
      {label}
    </span>
  );
};

// Button with realistic 3D effect
const Button3D = ({
  children,
  onClick,
  disabled = false,
  type = "button",
  variant = "primary",
  size = "md",
  icon: Icon,
  iconPosition = "left",
  loading = false,
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
  variant?: "primary" | "secondary" | "ghost" | "danger" | "success";
  size?: "sm" | "md" | "lg";
  icon?: React.ElementType;
  iconPosition?: "left" | "right";
  loading?: boolean;
  className?: string;
}) => {
  const variants = {
    primary: `
      bg-gradient-to-b from-blue-500 via-blue-600 to-blue-700
      text-white font-semibold
      border border-blue-600
      shadow-[0_1px_2px_rgba(0,0,0,0.1),0_4px_8px_rgba(59,130,246,0.3),inset_0_1px_0_rgba(255,255,255,0.2)]
      hover:from-blue-600 hover:via-blue-700 hover:to-blue-800
      hover:shadow-[0_2px_4px_rgba(0,0,0,0.1),0_8px_16px_rgba(59,130,246,0.35)]
      active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.2)]
      active:translate-y-px
    `,
    secondary: `
      bg-gradient-to-b from-white via-gray-50 to-gray-100
      text-gray-700 font-semibold
      border border-gray-300
      shadow-[0_1px_2px_rgba(0,0,0,0.05),0_2px_4px_rgba(0,0,0,0.05),inset_0_1px_0_rgba(255,255,255,1)]
      hover:from-gray-50 hover:via-gray-100 hover:to-gray-150
      hover:shadow-[0_2px_4px_rgba(0,0,0,0.08),0_4px_8px_rgba(0,0,0,0.06)]
      active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.1)]
      active:translate-y-px
    `,
    ghost: `
      bg-transparent text-gray-600 font-medium
      hover:bg-gray-100
      active:bg-gray-200
    `,
    danger: `
      bg-gradient-to-b from-rose-500 via-rose-600 to-rose-700
      text-white font-semibold
      border border-rose-600
      shadow-[0_1px_2px_rgba(0,0,0,0.1),0_4px_8px_rgba(244,63,94,0.3),inset_0_1px_0_rgba(255,255,255,0.2)]
      hover:from-rose-600 hover:via-rose-700 hover:to-rose-800
      active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.2)]
      active:translate-y-px
    `,
    success: `
      bg-gradient-to-b from-emerald-500 via-emerald-600 to-emerald-700
      text-white font-semibold
      border border-emerald-600
      shadow-[0_1px_2px_rgba(0,0,0,0.1),0_4px_8px_rgba(16,185,129,0.3),inset_0_1px_0_rgba(255,255,255,0.2)]
      hover:from-emerald-600 hover:via-emerald-700 hover:to-emerald-800
      active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.2)]
      active:translate-y-px
    `,
  };

  const sizes = {
    sm: "px-3 py-1.5 text-xs rounded-xl gap-1.5",
    md: "px-5 py-2.5 text-sm rounded-2xl gap-2",
    lg: "px-7 py-3.5 text-base rounded-2xl gap-2.5",
  };

  const iconSizes = {
    sm: "h-3.5 w-3.5",
    md: "h-4 w-4",
    lg: "h-5 w-5",
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`
        inline-flex items-center justify-center
        transition-all duration-150 ease-out
        disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none
        ${variants[variant]}
        ${sizes[size]}
        ${className}
      `}
    >
      {loading && <Loader2 className={`${iconSizes[size]} animate-spin`} />}
      {!loading && Icon && iconPosition === "left" && (
        <Icon className={iconSizes[size]} />
      )}
      {children}
      {!loading && Icon && iconPosition === "right" && (
        <Icon className={iconSizes[size]} />
      )}
    </button>
  );
};

// Input with depth effect
const Input3D = ({
  value,
  onChange,
  placeholder,
  type = "text",
  className = "",
  multiline = false,
  rows = 4,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  className?: string;
  multiline?: boolean;
  rows?: number;
  disabled?: boolean;
}) => {
  const baseStyles = `
    w-full rounded-2xl
    bg-gradient-to-b from-gray-50 to-white
    border border-gray-200
    shadow-[inset_0_2px_4px_rgba(0,0,0,0.04),0_1px_2px_rgba(255,255,255,0.8)]
    px-4 py-3 text-sm text-gray-900
    placeholder:text-gray-400
    outline-none transition-all duration-200
    focus:border-blue-400 focus:ring-4 focus:ring-blue-50
    focus:shadow-[inset_0_2px_4px_rgba(0,0,0,0.02),0_0_0_4px_rgba(59,130,246,0.1)]
    disabled:opacity-50 disabled:cursor-not-allowed
  `;

  if (multiline) {
    return (
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        disabled={disabled}
        className={`${baseStyles} resize-none ${className}`}
      />
    );
  }

  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      className={`${baseStyles} ${className}`}
    />
  );
};

// Select with depth
const Select3D = ({
  value,
  onChange,
  options,
  className = "",
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  className?: string;
  disabled?: boolean;
}) => (
  <select
    value={value}
    onChange={(e) => onChange(e.target.value)}
    disabled={disabled}
    className={`
      w-full rounded-2xl
      bg-gradient-to-b from-white to-gray-50
      border border-gray-200
      shadow-[0_1px_2px_rgba(0,0,0,0.05),inset_0_1px_0_rgba(255,255,255,1)]
      px-4 py-3 text-sm text-gray-900
      disabled:cursor-not-allowed disabled:opacity-50
      outline-none transition-all duration-200
      focus:border-blue-400 focus:ring-4 focus:ring-blue-50
      cursor-pointer appearance-none
      bg-[url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2220%22%20height%3D%2220%22%20viewBox%3D%220%200%2020%2020%22%3E%3Cpath%20fill%3D%22%236B7280%22%20d%3D%22M7%207l3%203%203-3%22%2F%3E%3C%2Fsvg%3E')]
      bg-[position:right_12px_center] bg-no-repeat
      ${className}
    `}
  >
    {options.map((option) => (
      <option key={option.value} value={option.value}>
        {option.label}
      </option>
    ))}
  </select>
);

// Empty State with illustration
const EmptyState = ({
  icon: Icon = Database,
  title,
  description,
  action,
}: {
  icon?: React.ElementType;
  title: string;
  description: string;
  action?: React.ReactNode;
}) => (
  <div className="flex flex-col items-center justify-center py-16 text-center">
    <div
      className="
        mb-6 flex h-20 w-20 items-center justify-center rounded-3xl
        bg-gradient-to-br from-gray-100 to-gray-200
        border border-gray-200
        shadow-[inset_0_2px_4px_rgba(0,0,0,0.04),0_4px_8px_rgba(0,0,0,0.04)]
      "
    >
      <Icon className="h-10 w-10 text-gray-400" strokeWidth={1.5} />
    </div>
    <h3 className="mb-2 text-lg font-semibold text-gray-900">{title}</h3>
    <p className="mb-6 max-w-sm text-sm text-gray-500 leading-relaxed">{description}</p>
    {action}
  </div>
);

const QueryLoadingState = ({
  title,
  description,
}: {
  title: string;
  description: string;
}) => (
  <div className="flex flex-col items-center justify-center py-12 text-center">
    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-100 bg-blue-50 shadow-sm">
      <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
    </div>
    <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
    <p className="mt-2 max-w-sm text-sm leading-relaxed text-gray-500">
      {description}
    </p>
  </div>
);

const QueryErrorState = ({
  title,
  description,
  retryLabel,
  isRetrying,
  onRetry,
}: {
  title: string;
  description: string;
  retryLabel: string;
  isRetrying: boolean;
  onRetry: () => void;
}) => (
  <div className="flex flex-col items-center justify-center py-12 text-center">
    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-100 bg-rose-50 shadow-sm">
      <AlertCircle className="h-6 w-6 text-rose-600" />
    </div>
    <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
    <p className="mt-2 max-w-sm text-sm leading-relaxed text-gray-500">
      {description}
    </p>
    <div className="mt-5">
      <Button3D
        variant="secondary"
        size="sm"
        icon={RefreshCw}
        loading={isRetrying}
        onClick={onRetry}
      >
        {retryLabel}
      </Button3D>
    </div>
  </div>
);

const AssistantQueryStatusBanner = ({
  statuses,
  loadingTitle,
  errorTitle,
}: {
  statuses: AssistantQueryStatus[];
  loadingTitle: string;
  errorTitle: string;
}) => {
  const failedStatuses = statuses.filter((status) => status.isError);
  const loadingStatuses = statuses.filter((status) => status.isLoading);

  if (failedStatuses.length > 0) {
    return (
      <GlassCard
        variant="inset"
        hover={false}
        className="border-rose-200/70 bg-gradient-to-br from-rose-50 via-white to-rose-50/60 p-5"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="text-sm font-semibold text-rose-900">
                {errorTitle}
              </p>
              <p className="mt-1 text-sm text-rose-800">
                Failed: {failedStatuses.map((status) => status.label).join(", ")}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {failedStatuses.map((status) => (
              <Button3D
                key={status.label}
                variant="secondary"
                size="sm"
                icon={RefreshCw}
                loading={status.isFetching}
                onClick={status.onRetry}
              >
                Retry {status.label}
              </Button3D>
            ))}
          </div>
        </div>
      </GlassCard>
    );
  }

  if (loadingStatuses.length > 0) {
    return (
      <GlassCard
        variant="inset"
        hover={false}
        className="border-blue-200/70 bg-gradient-to-br from-blue-50 via-white to-blue-50/60 p-5"
      >
        <div className="flex items-start gap-3">
          <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-blue-600" />
          <div>
            <p className="text-sm font-semibold text-blue-900">
              {loadingTitle}
            </p>
            <p className="mt-1 text-sm text-blue-800">
              Loading:{" "}
              {loadingStatuses.map((status) => status.label).join(", ")}
            </p>
          </div>
        </div>
      </GlassCard>
    );
  }

  return null;
};

// Section Header
const SectionHeader = ({
  icon: Icon,
  title,
  subtitle,
  action,
  accentColor = "blue",
}: {
  icon?: React.ElementType;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  accentColor?: "blue" | "emerald" | "amber" | "rose" | "violet" | "indigo";
}) => {
  const accents = {
    blue: "from-blue-500 to-blue-600 shadow-blue-500/25",
    emerald: "from-emerald-500 to-emerald-600 shadow-emerald-500/25",
    amber: "from-amber-500 to-amber-600 shadow-amber-500/25",
    rose: "from-rose-500 to-rose-600 shadow-rose-500/25",
    violet: "from-violet-500 to-violet-600 shadow-violet-500/25",
    indigo: "from-indigo-500 to-indigo-600 shadow-indigo-500/25",
  };

  return (
    <div className="flex items-start justify-between gap-4 mb-6">
      <div className="flex items-center gap-4">
        {Icon && (
          <div
            className={`
              flex h-12 w-12 items-center justify-center rounded-2xl
              bg-gradient-to-br ${accents[accentColor]}
              shadow-lg
            `}
          >
            <Icon className="h-6 w-6 text-white" strokeWidth={1.8} />
          </div>
        )}
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">{title}</h2>
          {subtitle && (
            <p className="mt-1 text-sm text-gray-500">{subtitle}</p>
          )}
        </div>
      </div>
      {action}
    </div>
  );
};

// Progress Bar with 3D effect
const ProgressBar3D = ({
  value,
  max = 100,
  showLabel = true,
  color = "blue",
}: {
  value: number;
  max?: number;
  showLabel?: boolean;
  color?: "blue" | "emerald" | "amber" | "rose" | "violet";
}) => {
  const percentage =
    max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;

  const colors = {
    blue: "from-blue-400 via-blue-500 to-blue-600",
    emerald: "from-emerald-400 via-emerald-500 to-emerald-600",
    amber: "from-amber-400 via-amber-500 to-amber-600",
    rose: "from-rose-400 via-rose-500 to-rose-600",
    violet: "from-violet-400 via-violet-500 to-violet-600",
  };

  return (
    <div className="w-full">
      {showLabel && (
        <div className="mb-2 flex justify-between text-xs text-gray-500">
          <span>Progress</span>
          <span className="font-semibold text-gray-700">{Math.round(percentage)}%</span>
        </div>
      )}
      <div
        className="
          h-3 w-full rounded-full
          bg-gradient-to-b from-gray-100 to-gray-200
          border border-gray-200
          shadow-[inset_0_2px_4px_rgba(0,0,0,0.08)]
          overflow-hidden
        "
      >
        <div
          className={`
            h-full rounded-full
            bg-gradient-to-r ${colors[color]}
            shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_1px_2px_rgba(0,0,0,0.1)]
            transition-all duration-500 ease-out
          `}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
};

const AssistantModal = ({
  title,
  description,
  children,
  footer,
  onClose,
  closeDisabled = false,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  footer: React.ReactNode;
  onClose: () => void;
  closeDisabled?: boolean;
}) => {
  const titleId = useId();
  const descriptionId = `${titleId}-description`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-md"
      onClick={() => {
        if (!closeDisabled) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className="w-full max-w-2xl rounded-3xl border border-white/70 bg-white p-6 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h3 id={titleId} className="text-xl font-bold text-gray-900">
              {title}
            </h3>
            {description && (
              <p id={descriptionId} className="mt-1 text-sm text-gray-500">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            disabled={closeDisabled}
            onClick={onClose}
            className="rounded-xl p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5">{children}</div>

        <div className="mt-6 flex justify-end gap-3 border-t border-gray-100 pt-5">
          {footer}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function IndividualAssistantPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const tab = getTab(pathname);
  const routeConversationId = getRouteConversationId(pathname);
  const routeTrainingSourceId = getRouteTrainingSourceId(pathname);
  const routeTrainingJobId = getRouteTrainingJobId(pathname);
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const speechRecognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  // Data fetching hooks
  const conversationsQuery = useIndividualConversations();
  const providerQuery = useIndividualAIProvider();
  const startProvider = useStartIndividualAIProvider();
  const deleteConversation = useDeleteIndividualConversation();
  const renameConversation = useRenameIndividualConversation();
  const exportConversation = useExportIndividualConversation();
  const submitFeedback = useSubmitIndividualAssistantFeedback();
  const knowledgeStatsQuery = useIndividualKnowledgeStats();
  const trainingSourcesQuery = useIndividualTrainingSources();
  const trainingJobsQuery = useIndividualTrainingJobs();
  const trainingJobStatusQuery = useIndividualTrainingJobStatus(
    routeTrainingJobId,
  );
  const knowledgeDocsQuery = useIndividualKnowledgeDocuments();
  const feedbackSummaryQuery = useIndividualAssistantFeedbackSummary();
  const knowledgeEntitiesQuery = useIndividualKnowledgeEntities();
  const knowledgeGraphQuery = useIndividualKnowledgeGraph();
  const knowledgeAnalyticsQuery = useIndividualKnowledgeAnalytics();
  const createTrainingSource = useCreateIndividualTrainingSource();
  const updateTrainingSource = useUpdateIndividualTrainingSource();
  const deleteTrainingSource = useDeleteIndividualTrainingSource();
  const startTrainingJob = useStartIndividualTrainingJob();
  const { data: conversations = [] } = conversationsQuery;
  const { data: provider } = providerQuery;
  const { data: knowledgeStats } = knowledgeStatsQuery;
  const { data: trainingSources = [] } = trainingSourcesQuery;
  const { data: trainingJobs = [] } = trainingJobsQuery;
  const selectedTrainingJob =
    trainingJobStatusQuery.data ??
    trainingJobs.find((job) => job.id === routeTrainingJobId) ??
    null;
  const { data: knowledgeDocs = [] } = knowledgeDocsQuery;
  const { data: feedbackSummary } = feedbackSummaryQuery;
  const { data: knowledgeEntities = [] } = knowledgeEntitiesQuery;
  const { data: knowledgeGraph } = knowledgeGraphQuery;
  const { data: knowledgeAnalytics } = knowledgeAnalyticsQuery;

  // State
  const [conversationId, setConversationId] = useState<string | null>(
    routeConversationId,
  );
  const [feedbackByMessageId, setFeedbackByMessageId] = useState<
    Record<string, AssistantFeedbackRating>
  >({});
  const messagesQuery = useIndividualConversationMessages(conversationId);
  const { data: loadedMessages } = messagesQuery;
  const { isStreaming, stream, streamWithFile, abort } = useConciergeStream();
  const [messages, setMessages] = useState<ChatUiMessage[]>([initialAssistantMessage]);
  const [input, setInput] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [streamError, setStreamError] = useState("");
  const [speechError, setSpeechError] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [conversationToDelete, setConversationToDelete] =
    useState<IndividualConversation | null>(null);
  const [conversationDeleteError, setConversationDeleteError] = useState("");
  const [renamingConversation, setRenamingConversation] =
    useState<IndividualConversation | null>(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [renameError, setRenameError] = useState("");
  const [sourceToDelete, setSourceToDelete] =
    useState<IndividualTrainingSource | null>(null);
  const [editingSource, setEditingSource] =
    useState<IndividualTrainingSource | null>(null);
  const [sourceEditForm, setSourceEditForm] =
    useState<SourceEditForm>(() => createEmptySourceEditForm());
  const [sourceEditError, setSourceEditError] = useState("");
  const [sourceForm, setSourceForm] = useState<SourceCreateForm>({
    source_type: "text",
    title: "",
    content: "",
    url: "",
    question: "",
    answer: "",
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [hasAttemptedAutoStart, setHasAttemptedAutoStart] = useState(false);

  // Effects
  useEffect(() => {
    if (tab !== "chat" || conversationId === routeConversationId) {
      return;
    }

    abort();
    setConversationId(routeConversationId);
    setStreamError("");
    setSpeechError("");
    setFeedbackByMessageId({});
  }, [abort, conversationId, routeConversationId, tab]);

  useEffect(() => {
    if (isStreaming) {
      return;
    }

    if (!conversationId || loadedMessages) {
      setMessages(mapConversationMessages(loadedMessages));
      setFeedbackByMessageId({});
    }
  }, [conversationId, isStreaming, loadedMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (
      !provider ||
      hasAttemptedAutoStart ||
      startProvider.isPending ||
      provider.provider !== "ollama" ||
      provider.providerStatus !== "offline" ||
      !provider.autoStartSupported
    ) {
      return;
    }

    setHasAttemptedAutoStart(true);
    startProvider.mutate();
  }, [hasAttemptedAutoStart, provider, startProvider]);

  useEffect(
    () => () => {
      speechRecognitionRef.current?.abort();
    },
    [],
  );

  // Computed values
  const isProviderStarting =
    startProvider.isPending || provider?.providerStatus === "starting";
  const providerReady = provider?.ready ?? false;
  const chatReady = providerReady && (provider?.capabilities.chat ?? false);
  const trainingReady =
    providerReady && (provider?.capabilities.training ?? false);
  const providerStatusBadge: StatusBadgeState = providerQuery.isError
    ? {
        label: "Status failed",
        status: "error",
      }
    : getProviderStatusBadge(provider, isStreaming, isProviderStarting);
  const providerStatusMessage =
    providerQuery.isError
      ? "AI provider status could not be loaded. Retry the status check."
      : provider?.statusMessage ||
        (isProviderStarting
          ? "Starting Ollama locally..."
          : "Checking AI provider status...");
  const canAttemptProviderStart =
    provider?.provider === "ollama" &&
    provider.autoStartSupported &&
    provider.providerStatus === "offline" &&
    !startProvider.isPending;
  const sendDisabled =
    isStreaming || !chatReady || (!input.trim() && !selectedFile);
  const attachmentDisabled = !chatReady || isStreaming;
  const sourceTitle = sourceForm.title.trim();
  const sourceContent = sourceForm.content.trim();
  const sourceUrl = sourceForm.url.trim();
  const sourceQuestion = sourceForm.question.trim();
  const sourceAnswer = sourceForm.answer.trim();
  const sourceFormRequiresTrainingProvider = sourceForm.source_type !== "url";
  const sourceFormIsComplete =
    sourceForm.source_type === "qa_pair"
      ? Boolean(sourceTitle && sourceQuestion && sourceAnswer)
      : sourceForm.source_type === "url"
        ? Boolean(sourceTitle && sourceUrl)
        : Boolean(sourceTitle && sourceContent);
  const sourceFormInputsDisabled =
    createTrainingSource.isPending ||
    (sourceFormRequiresTrainingProvider && !trainingReady);
  const sourceFormSubmitDisabled =
    createTrainingSource.isPending ||
    !sourceFormIsComplete ||
    (sourceFormRequiresTrainingProvider && !trainingReady);
  const sourceEditFormIsComplete = isTrainingSourceEditComplete(
    editingSource,
    sourceEditForm,
  );
  const documentsMetricValue =
    knowledgeStatsQuery.isLoading && knowledgeDocsQuery.isLoading
      ? "Loading"
      : knowledgeStats?.totalDocs ?? knowledgeDocs.length;
  const embeddingsMetricValue = knowledgeStatsQuery.isLoading
    ? "Loading"
    : knowledgeStatsQuery.isError
      ? "N/A"
      : knowledgeStats?.embeddedChunks ?? 0;
  const sourcesMetricValue =
    knowledgeStatsQuery.isLoading && trainingSourcesQuery.isLoading
      ? "Loading"
      : knowledgeStats?.trainingSources ?? trainingSources.length;
  const coverageMetricValue = knowledgeStatsQuery.isLoading
    ? "Loading"
    : knowledgeStatsQuery.isError
      ? "N/A"
      : `${knowledgeStats?.embeddingCoverage ?? 0}%`;
  const knowledgeQueryStatuses: AssistantQueryStatus[] = [
    {
      label: "stats",
      isLoading: knowledgeStatsQuery.isLoading,
      isFetching: knowledgeStatsQuery.isFetching,
      isError: knowledgeStatsQuery.isError,
      onRetry: () => {
        void knowledgeStatsQuery.refetch();
      },
    },
    {
      label: "training sources",
      isLoading: trainingSourcesQuery.isLoading,
      isFetching: trainingSourcesQuery.isFetching,
      isError: trainingSourcesQuery.isError,
      onRetry: () => {
        void trainingSourcesQuery.refetch();
      },
    },
    {
      label: "training jobs",
      isLoading: trainingJobsQuery.isLoading,
      isFetching: trainingJobsQuery.isFetching,
      isError: trainingJobsQuery.isError,
      onRetry: () => {
        void trainingJobsQuery.refetch();
      },
    },
    {
      label: "documents",
      isLoading: knowledgeDocsQuery.isLoading,
      isFetching: knowledgeDocsQuery.isFetching,
      isError: knowledgeDocsQuery.isError,
      onRetry: () => {
        void knowledgeDocsQuery.refetch();
      },
    },
    {
      label: "feedback",
      isLoading: feedbackSummaryQuery.isLoading,
      isFetching: feedbackSummaryQuery.isFetching,
      isError: feedbackSummaryQuery.isError,
      onRetry: () => {
        void feedbackSummaryQuery.refetch();
      },
    },
    {
      label: "entities",
      isLoading: knowledgeEntitiesQuery.isLoading,
      isFetching: knowledgeEntitiesQuery.isFetching,
      isError: knowledgeEntitiesQuery.isError,
      onRetry: () => {
        void knowledgeEntitiesQuery.refetch();
      },
    },
    {
      label: "graph",
      isLoading: knowledgeGraphQuery.isLoading,
      isFetching: knowledgeGraphQuery.isFetching,
      isError: knowledgeGraphQuery.isError,
      onRetry: () => {
        void knowledgeGraphQuery.refetch();
      },
    },
    {
      label: "analytics",
      isLoading: knowledgeAnalyticsQuery.isLoading,
      isFetching: knowledgeAnalyticsQuery.isFetching,
      isError: knowledgeAnalyticsQuery.isError,
      onRetry: () => {
        void knowledgeAnalyticsQuery.refetch();
      },
    },
  ];
  const providerQueryStatus: AssistantQueryStatus = {
    label: "AI provider",
    isLoading: providerQuery.isLoading,
    isFetching: providerQuery.isFetching,
    isError: providerQuery.isError,
    onRetry: () => {
      void providerQuery.refetch();
    },
  };

  const activeConversation = useMemo(
    () => conversations.find((item) => item.id === conversationId) || null,
    [conversationId, conversations]
  );

  const filteredConversations = useMemo(() => {
    if (!searchQuery.trim()) return conversations;
    const query = searchQuery.toLowerCase();
    return conversations.filter(
      (c) => c.title?.toLowerCase().includes(query)
    );
  }, [conversations, searchQuery]);

  // Handlers
  const handleNewChat = useCallback(() => {
    abort();
    navigate("/i/assistant/chat");
    setConversationId(null);
    setMessages([initialAssistantMessage]);
    setInput("");
    setSelectedFile(null);
    setStreamError("");
    setSpeechError("");
    setFeedbackByMessageId({});
  }, [abort, navigate]);

  const openConversation = useCallback(
    (conversation: IndividualConversation) => {
      if (conversation.id !== conversationId) {
        abort();
      }

      setConversationId(conversation.id);
      setStreamError("");
      setSpeechError("");
      setFeedbackByMessageId({});
      navigate(getConversationRoute(conversation.id));
    },
    [abort, conversationId, navigate],
  );

  const requestDeleteConversation = useCallback(
    (conversation: IndividualConversation) => {
      setConversationToDelete(conversation);
      setConversationDeleteError("");
    },
    [],
  );

  const cancelDeleteConversation = useCallback(() => {
    if (!deleteConversation.isPending) {
      setConversationToDelete(null);
      setConversationDeleteError("");
    }
  }, [deleteConversation.isPending]);

  const handleConfirmDeleteConversation = useCallback(async () => {
    if (!conversationToDelete) {
      return;
    }

    setConversationDeleteError("");

    try {
      await deleteConversation.mutateAsync(conversationToDelete.id);
      if (conversationId === conversationToDelete.id) {
        handleNewChat();
      }
      setConversationToDelete(null);
    } catch (error) {
      setConversationDeleteError(
        getMutationErrorMessage(error, "Failed to delete conversation."),
      );
    }
  }, [conversationId, conversationToDelete, deleteConversation, handleNewChat]);

  const handleStartProvider = useCallback(() => {
    setHasAttemptedAutoStart(true);
    startProvider.mutate();
  }, [startProvider]);

  const handleVoiceInput = useCallback(() => {
    if (isListening) {
      speechRecognitionRef.current?.stop();
      return;
    }

    const SpeechRecognitionConstructor = getBrowserSpeechRecognition();

    if (!SpeechRecognitionConstructor) {
      setSpeechError("Voice input is not supported by this browser.");
      return;
    }

    const recognition = new SpeechRecognitionConstructor();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = navigator.language || "en-US";
    recognition.onresult = (event) => {
      const transcripts: string[] = [];

      for (
        let index = event.resultIndex;
        index < event.results.length;
        index += 1
      ) {
        const transcript = event.results[index][0].transcript.trim();
        if (transcript) {
          transcripts.push(transcript);
        }
      }

      const combinedTranscript = transcripts.join(" ").trim();
      if (!combinedTranscript) {
        return;
      }

      setInput((current) =>
        current.trim()
          ? `${current.trim()} ${combinedTranscript}`
          : combinedTranscript,
      );
    };
    recognition.onerror = (event) => {
      setSpeechError(
        event.message || `Voice input failed with ${event.error}.`,
      );
      setIsListening(false);
    };
    recognition.onend = () => {
      setIsListening(false);
      speechRecognitionRef.current = null;
    };

    try {
      setSpeechError("");
      speechRecognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Voice input could not be started.";
      setSpeechError(message);
      setIsListening(false);
      speechRecognitionRef.current = null;
    }
  }, [isListening]);

  const handleSend = useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed && !selectedFile) return;
    if (!chatReady) {
      setStreamError(providerStatusMessage);
      return;
    }

    const optimisticUserMessage: ChatUiMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: trimmed || `Attached file: ${selectedFile?.name}`,
      created_at: new Date().toISOString(),
      attachment: selectedFile
        ? {
            name: selectedFile.name,
            type: selectedFile.type || "application/octet-stream",
            size: selectedFile.size,
            url: "",
          }
        : null,
    };

    const optimisticAssistantMessage: ChatUiMessage = {
      id: `assistant-${Date.now()}`,
      role: "assistant",
      content: "",
      created_at: new Date().toISOString(),
      citations: [],
      confidence: null,
      searchMethod: null,
    };

    setStreamError("");

    const currentConversationId = conversationId;
    const currentFile = selectedFile;
    let resolvedConversationId = currentConversationId;
    let streamAccepted = false;

    const commonCallbacks = {
      onStart: () => {
        streamAccepted = true;
        setMessages((current) => [
          ...current.filter((item) => item.id !== initialAssistantMessage.id),
          optimisticUserMessage,
          optimisticAssistantMessage,
        ]);
        setInput("");
        setSelectedFile(null);
        setStreamError("");
      },
      onMeta: (meta: {
        conversationId?: string;
        confidence?: IndividualAssistantConfidence;
        citations?: IndividualAssistantCitation[];
        searchMethod?: string;
        attachment?: IndividualAssistantAttachment;
      }) => {
        if (meta.conversationId) {
          resolvedConversationId = meta.conversationId;
          if (!currentConversationId) {
            setConversationId(meta.conversationId);
            navigate(getConversationRoute(meta.conversationId), {
              replace: true,
            });
          }
          invalidateIndividualAssistantConversationCaches(
            queryClient,
            meta.conversationId,
          );
        }

        setMessages((current) =>
          current.map((item) => {
            if (item.id === optimisticAssistantMessage.id) {
              return {
                ...item,
                confidence: meta.confidence ?? item.confidence,
                citations: meta.citations ?? item.citations,
                searchMethod: meta.searchMethod ?? item.searchMethod,
              };
            }
            if (item.id === optimisticUserMessage.id && meta.attachment) {
              return { ...item, attachment: meta.attachment };
            }
            return item;
          })
        );
      },
      onDelta: (text: string) => {
        setMessages((current) =>
          current.map((item) =>
            item.id === optimisticAssistantMessage.id
              ? { ...item, content: `${item.content}${text}` }
              : item
          )
        );
      },
      onDone: () => {
        invalidateIndividualAssistantConversationCaches(
          queryClient,
          resolvedConversationId,
        );
      },
      onError: (message: string) => {
        setStreamError(message);
        if (!streamAccepted) {
          return;
        }
        setMessages((current) =>
          current.map((item) =>
            item.id === optimisticAssistantMessage.id
              ? {
                  ...item,
                  content: item.content || "I encountered an error processing your request.",
                }
              : item
          )
        );
      },
    };

    if (currentFile) {
      await streamWithFile(
        {
          message: trimmed || `Analyze this file: ${currentFile.name}`,
          conversationId: currentConversationId || undefined,
          file: currentFile,
        },
        commonCallbacks
      );
      return;
    }

    await stream(
      {
        message: trimmed,
        conversationId: currentConversationId || undefined,
      },
      commonCallbacks
    );
  }, [
    chatReady,
    conversationId,
    input,
    providerStatusMessage,
    queryClient,
    selectedFile,
    stream,
    streamWithFile,
    navigate,
  ]);

  const openRenameConversation = useCallback(
    (conversation: IndividualConversation) => {
      setRenamingConversation(conversation);
      setRenameTitle(conversation.title || "Untitled conversation");
      setRenameError("");
    },
    [],
  );

  const closeRenameConversation = useCallback(() => {
    if (!renameConversation.isPending) {
      setRenamingConversation(null);
      setRenameTitle("");
      setRenameError("");
    }
  }, [renameConversation.isPending]);

  const handleSaveConversationRename = useCallback(async () => {
    if (!renamingConversation) {
      return;
    }

    const nextTitle = renameTitle.trim();
    const currentTitle = renamingConversation.title || "Untitled conversation";

    if (!nextTitle) {
      setRenameError("Conversation title is required.");
      return;
    }

    if (nextTitle === currentTitle) {
      closeRenameConversation();
      return;
    }

    try {
      await renameConversation.mutateAsync({
        id: renamingConversation.id,
        title: nextTitle,
      });
      closeRenameConversation();
    } catch (error) {
      setRenameError(
        getMutationErrorMessage(error, "Failed to rename conversation."),
      );
    }
  }, [
    closeRenameConversation,
    renameConversation,
    renameTitle,
    renamingConversation,
  ]);

  const openSourceEditor = useCallback((source: IndividualTrainingSource) => {
    setEditingSource(source);
    setSourceEditForm(buildSourceEditForm(source));
    setSourceEditError("");
    navigate(getTrainingSourceRoute(source.id));
  }, [navigate]);

  const closeSourceEditor = useCallback(() => {
    if (!updateTrainingSource.isPending) {
      setEditingSource(null);
      setSourceEditForm(createEmptySourceEditForm());
      setSourceEditError("");
      if (routeTrainingSourceId) {
        navigate("/i/assistant/knowledge", { replace: true });
      }
    }
  }, [navigate, routeTrainingSourceId, updateTrainingSource.isPending]);

  useEffect(() => {
    if (tab !== "knowledge" || updateTrainingSource.isPending) {
      return;
    }

    if (!routeTrainingSourceId) {
      if (editingSource) {
        setEditingSource(null);
        setSourceEditForm(createEmptySourceEditForm());
        setSourceEditError("");
      }
      return;
    }

    if (trainingSourcesQuery.isLoading || trainingSourcesQuery.isError) {
      return;
    }

    const routeSource = trainingSources.find(
      (source) => source.id === routeTrainingSourceId,
    );

    if (!routeSource) {
      setEditingSource(null);
      setSourceEditForm(createEmptySourceEditForm());
      setSourceEditError("");
      navigate("/i/assistant/knowledge", { replace: true });
      return;
    }

    if (editingSource?.id !== routeSource.id) {
      setEditingSource(routeSource);
      setSourceEditForm(buildSourceEditForm(routeSource));
      setSourceEditError("");
    }
  }, [
    editingSource,
    navigate,
    routeTrainingSourceId,
    tab,
    trainingSources,
    trainingSourcesQuery.isError,
    trainingSourcesQuery.isLoading,
    updateTrainingSource.isPending,
  ]);

  const handleSaveSourceEdit = useCallback(async () => {
    if (!editingSource) {
      return;
    }

    if (!isTrainingSourceEditComplete(editingSource, sourceEditForm)) {
      setSourceEditError("Complete the required fields before saving.");
      return;
    }

    try {
      await updateTrainingSource.mutateAsync(
        buildTrainingSourceUpdatePayload(editingSource, sourceEditForm),
      );
      closeSourceEditor();
    } catch (error) {
      setSourceEditError(
        getMutationErrorMessage(error, "Failed to update training source."),
      );
    }
  }, [closeSourceEditor, editingSource, sourceEditForm, updateTrainingSource]);

  const requestDeleteSource = useCallback((source: IndividualTrainingSource) => {
    setSourceToDelete(source);
  }, []);

  const cancelDeleteSource = useCallback(() => {
    if (!deleteTrainingSource.isPending) {
      setSourceToDelete(null);
    }
  }, [deleteTrainingSource.isPending]);

  const handleConfirmDeleteSource = useCallback(async () => {
    if (!sourceToDelete) {
      return;
    }

    await deleteTrainingSource.mutateAsync(sourceToDelete.id);
    if (editingSource?.id === sourceToDelete.id) {
      closeSourceEditor();
    }
    setSourceToDelete(null);
  }, [
    closeSourceEditor,
    deleteTrainingSource,
    editingSource?.id,
    sourceToDelete,
  ]);

  const openTrainingJobDetails = useCallback(
    (jobId: string) => {
      navigate(getTrainingJobRoute(jobId));
    },
    [navigate],
  );

  const closeTrainingJobDetails = useCallback(() => {
    navigate("/i/assistant/knowledge", { replace: true });
  }, [navigate]);

  const handleExportConversation = useCallback(
    async (id: string, title: string) => {
      const payload = await exportConversation.mutateAsync(id);
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const href = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = href;
      link.download = `${title || "conversation"}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(href);
    },
    [exportConversation]
  );

  const handleFeedback = useCallback(
    async (messageId: string, rating: AssistantFeedbackRating) => {
      if (!conversationId) return;
      await submitFeedback.mutateAsync({ messageId, conversationId, rating });
      setFeedbackByMessageId((current) => ({ ...current, [messageId]: rating }));
    },
    [conversationId, submitFeedback]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        void handleSend();
      }
    },
    [handleSend]
  );

  // ============================================================================
  // KNOWLEDGE TAB
  // ============================================================================
  if (tab === "knowledge") {
    return (
      <div className={assistantShellClass}>
        {routeTrainingJobId && (
          <AssistantModal
            title="Training Job Details"
            description="Live embedding and indexing status for this knowledge training job."
            onClose={closeTrainingJobDetails}
            footer={
              <>
                <Button3D
                  variant="secondary"
                  icon={RefreshCw}
                  loading={trainingJobStatusQuery.isFetching}
                  onClick={() => {
                    void trainingJobStatusQuery.refetch();
                  }}
                >
                  Refresh Status
                </Button3D>
                <Button3D variant="primary" onClick={closeTrainingJobDetails}>
                  Close
                </Button3D>
              </>
            }
          >
            {trainingJobStatusQuery.isLoading && !selectedTrainingJob ? (
              <QueryLoadingState
                title="Loading training job"
                description="Checking the live training job status."
              />
            ) : trainingJobStatusQuery.isError && !selectedTrainingJob ? (
              <QueryErrorState
                title="Training job unavailable"
                description="This training job could not be loaded from the status endpoint."
                retryLabel="Retry job status"
                isRetrying={trainingJobStatusQuery.isFetching}
                onRetry={() => {
                  void trainingJobStatusQuery.refetch();
                }}
              />
            ) : selectedTrainingJob ? (
              <div className="space-y-5">
                {trainingJobStatusQuery.isError ? (
                  <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                    <p className="text-sm text-amber-800">
                      The live status endpoint is currently unavailable. Showing
                      the latest job summary already loaded in the job list.
                    </p>
                  </div>
                ) : null}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <GlassCard variant="inset" hover={false} className="p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Status
                    </p>
                    <div className="mt-3">
                      <StatusBadge
                        {...getTrainingJobBadgeState(selectedTrainingJob.status)}
                        size="lg"
                      />
                    </div>
                  </GlassCard>
                  <GlassCard variant="inset" hover={false} className="p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Model
                    </p>
                    <p className="mt-3 text-lg font-bold text-gray-900">
                      {selectedTrainingJob.model_name || "Not recorded"}
                    </p>
                  </GlassCard>
                </div>

                <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">
                        Job {selectedTrainingJob.id}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        Created {formatDateTime(selectedTrainingJob.created_at)}
                        {selectedTrainingJob.completed_at
                          ? ` / Completed ${formatDateTime(
                              selectedTrainingJob.completed_at,
                            )}`
                          : ""}
                      </p>
                    </div>
                    {trainingJobStatusQuery.isFetching ? (
                      <StatusBadge
                        label="Refreshing"
                        status="processing"
                        pulse
                        size="sm"
                      />
                    ) : null}
                  </div>
                  <ProgressBar3D
                    value={selectedTrainingJob.embedded_chunks}
                    max={selectedTrainingJob.total_chunks}
                    color={getTrainingJobProgressColor(selectedTrainingJob.status)}
                  />
                  <div className="mt-4 grid grid-cols-2 gap-3 text-sm text-gray-600">
                    <div className="rounded-xl bg-gray-50 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                        Documents
                      </p>
                      <p className="mt-1 font-bold text-gray-900">
                        {selectedTrainingJob.processed_docs}/
                        {selectedTrainingJob.total_docs}
                      </p>
                    </div>
                    <div className="rounded-xl bg-gray-50 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                        Chunks
                      </p>
                      <p className="mt-1 font-bold text-gray-900">
                        {selectedTrainingJob.embedded_chunks}/
                        {selectedTrainingJob.total_chunks}
                      </p>
                    </div>
                  </div>
                </div>

                {selectedTrainingJob.error_message ? (
                  <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
                    <p className="text-sm text-rose-700">
                      {selectedTrainingJob.error_message}
                    </p>
                  </div>
                ) : null}
              </div>
            ) : (
              <EmptyState
                icon={Cpu}
                title="Training job not found"
                description="This training job either no longer exists or belongs to a different individual account."
              />
            )}
          </AssistantModal>
        )}

        {editingSource && (
          <AssistantModal
            title="Edit Training Source"
            description="Source type is locked so generated knowledge stays consistent."
            onClose={closeSourceEditor}
            closeDisabled={updateTrainingSource.isPending}
            footer={
              <>
                <Button3D
                  variant="secondary"
                  onClick={closeSourceEditor}
                  disabled={updateTrainingSource.isPending}
                >
                  Cancel
                </Button3D>
                <Button3D
                  variant="primary"
                  icon={Pencil}
                  loading={updateTrainingSource.isPending}
                  disabled={!sourceEditFormIsComplete}
                  onClick={handleSaveSourceEdit}
                >
                  Save Source
                </Button3D>
              </>
            }
          >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  Source Type
                </label>
                <div className="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3">
                  <StatusBadge
                    label={editingSource.source_type.replace(/_/g, " ")}
                    status="info"
                    size="sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  Status
                </label>
                <Select3D
                  value={sourceEditForm.status}
                  disabled={updateTrainingSource.isPending}
                  onChange={(value) => {
                    if (value === "active" || value === "archived") {
                      setSourceEditForm((current) => ({
                        ...current,
                        status: value,
                      }));
                    }
                  }}
                  options={[
                    { value: "active", label: "Active" },
                    { value: "archived", label: "Archived" },
                  ]}
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-gray-700">
                Title
              </label>
              <Input3D
                value={sourceEditForm.title}
                disabled={updateTrainingSource.isPending}
                onChange={(value) =>
                  setSourceEditForm((current) => ({
                    ...current,
                    title: value,
                  }))
                }
                placeholder="Training source title"
              />
            </div>

            {editingSource.source_type === "qa_pair" ? (
              <div className="space-y-5">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Question
                  </label>
                  <Input3D
                    value={sourceEditForm.question}
                    disabled={updateTrainingSource.isPending}
                    onChange={(value) =>
                      setSourceEditForm((current) => ({
                        ...current,
                        question: value,
                      }))
                    }
                    placeholder="Question the assistant should recognize"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Answer
                  </label>
                  <Input3D
                    value={sourceEditForm.answer}
                    disabled={updateTrainingSource.isPending}
                    onChange={(value) =>
                      setSourceEditForm((current) => ({
                        ...current,
                        answer: value,
                      }))
                    }
                    placeholder="Answer the assistant should use"
                    multiline
                    rows={5}
                  />
                </div>
              </div>
            ) : editingSource.source_type === "url" ? (
              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  URL
                </label>
                <Input3D
                  value={sourceEditForm.url}
                  disabled={updateTrainingSource.isPending}
                  onChange={(value) =>
                    setSourceEditForm((current) => ({
                      ...current,
                      url: value,
                    }))
                  }
                  placeholder="https://example.com/source"
                />
              </div>
            ) : (
              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  Content
                </label>
                <Input3D
                  value={sourceEditForm.content}
                  disabled={updateTrainingSource.isPending}
                  onChange={(value) =>
                    setSourceEditForm((current) => ({
                      ...current,
                      content: value,
                    }))
                  }
                  placeholder="Knowledge content"
                  multiline
                  rows={8}
                />
              </div>
            )}

            {sourceEditError && (
              <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
                <p className="text-sm text-rose-700">{sourceEditError}</p>
              </div>
            )}
          </AssistantModal>
        )}

        <ConfirmModal
          isOpen={Boolean(sourceToDelete)}
          title="Delete training source"
          message={`Delete "${sourceToDelete?.title ?? "this training source"}"? Its generated chunks will also be removed.`}
          confirmLabel="Delete Source"
          loading={deleteTrainingSource.isPending}
          onConfirm={() => {
            void handleConfirmDeleteSource();
          }}
          onCancel={cancelDeleteSource}
        />

        {/* Background Pattern */}
        <div className={assistantBackgroundPatternClass} />

        <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col gap-8 overflow-y-auto p-6 lg:p-8">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-gray-900">
                Knowledge Base
              </h1>
              <p className="mt-2 text-gray-500">
                Manage your AI's knowledge sources and training data
              </p>
            </div>
            <Button3D
              variant="primary"
              icon={RefreshCw}
              onClick={() => startTrainingJob.mutate()}
              loading={startTrainingJob.isPending}
              disabled={!trainingReady}
            >
              Retrain Model
            </Button3D>
          </div>

          {!trainingReady && (
            <GlassCard
              variant="inset"
              hover={false}
              className="border-amber-200/70 bg-gradient-to-br from-amber-50 via-white to-amber-50/60 p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 items-start gap-3">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <div>
                    <p className="text-sm font-semibold text-amber-900">
                      Training unavailable
                    </p>
                    <p className="mt-1 text-sm text-amber-800">
                      {providerStatusMessage}
                    </p>
                    {provider?.manualCommand && (
                      <p className="mt-2 text-xs font-medium text-amber-700">
                        Run: <code>{provider.manualCommand}</code>
                      </p>
                    )}
                  </div>
                </div>
                {providerQuery.isError ? (
                  <Button3D
                    variant="secondary"
                    icon={RefreshCw}
                    loading={providerQuery.isFetching}
                    onClick={providerQueryStatus.onRetry}
                  >
                    Retry provider
                  </Button3D>
                ) : canAttemptProviderStart ? (
                  <Button3D
                    variant="secondary"
                    icon={RefreshCw}
                    onClick={handleStartProvider}
                    loading={startProvider.isPending}
                  >
                    Start Ollama
                  </Button3D>
                ) : null}
              </div>
            </GlassCard>
          )}

          <AssistantQueryStatusBanner
            statuses={knowledgeQueryStatuses}
            loadingTitle="Loading AI workspace data"
            errorTitle="Some AI workspace data could not be loaded"
          />

          {/* Metrics */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
            <MetricCard3D
              icon={Brain}
              label="Documents"
              value={documentsMetricValue}
              hint="Indexed knowledge files"
              accentColor="blue"
            />
            <MetricCard3D
              icon={Sparkles}
              label="Embeddings"
              value={embeddingsMetricValue}
              hint="AI-searchable fragments"
              accentColor="violet"
            />
            <MetricCard3D
              icon={Database}
              label="Sources"
              value={sourcesMetricValue}
              hint="Manual training entries"
              accentColor="emerald"
            />
            <MetricCard3D
              icon={Target}
              label="Coverage"
              value={coverageMetricValue}
              hint="Knowledge base utilization"
              accentColor="amber"
            />
          </div>

          {/* Analytics Row */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <GlassCard variant="elevated" className="p-6">
              {feedbackSummaryQuery.isLoading ? (
                <QueryLoadingState
                  title="Loading feedback"
                  description="Checking assistant feedback totals."
                />
              ) : feedbackSummaryQuery.isError ? (
                <QueryErrorState
                  title="Couldn't load feedback"
                  description="Assistant satisfaction totals could not be retrieved."
                  retryLabel="Retry feedback"
                  isRetrying={feedbackSummaryQuery.isFetching}
                  onRetry={() => {
                    void feedbackSummaryQuery.refetch();
                  }}
                />
              ) : (
                <>
                  <div className="flex items-center gap-4 mb-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 shadow-lg shadow-emerald-500/25">
                      <ThumbsUp className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-500">Satisfaction Rate</p>
                      <p className="text-3xl font-bold text-gray-900">
                        {feedbackSummary?.satisfaction ?? 0}%
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-sm text-gray-500">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                      {feedbackSummary?.thumbsUp ?? 0} helpful
                    </span>
                    <span className="flex items-center gap-1.5">
                      <XCircle className="h-4 w-4 text-rose-500" />
                      {feedbackSummary?.thumbsDown ?? 0} needs work
                    </span>
                  </div>
                </>
              )}
            </GlassCard>

            <GlassCard variant="elevated" className="p-6">
              {knowledgeAnalyticsQuery.isLoading ? (
                <QueryLoadingState
                  title="Loading analytics"
                  description="Checking knowledge search performance."
                />
              ) : knowledgeAnalyticsQuery.isError ? (
                <QueryErrorState
                  title="Couldn't load analytics"
                  description="Knowledge search analytics could not be retrieved."
                  retryLabel="Retry analytics"
                  isRetrying={knowledgeAnalyticsQuery.isFetching}
                  onRetry={() => {
                    void knowledgeAnalyticsQuery.refetch();
                  }}
                />
              ) : (
                <>
                  <div className="flex items-center gap-4 mb-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-violet-600 shadow-lg shadow-violet-500/25">
                      <BarChart3 className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-500">Total Searches</p>
                      <p className="text-3xl font-bold text-gray-900">
                        {knowledgeAnalytics?.summary.totalSearches ?? 0}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm text-gray-500">
                    Average response time:{" "}
                    <span className="font-semibold text-gray-700">
                      {knowledgeAnalytics?.summary.avgResponseTimeMs ?? 0}ms
                    </span>
                  </p>
                </>
              )}
            </GlassCard>

            <GlassCard variant="elevated" className="p-6">
              {knowledgeGraphQuery.isLoading ? (
                <QueryLoadingState
                  title="Loading graph"
                  description="Checking extracted entities and relations."
                />
              ) : knowledgeGraphQuery.isError ? (
                <QueryErrorState
                  title="Couldn't load graph"
                  description="Knowledge graph totals could not be retrieved."
                  retryLabel="Retry graph"
                  isRetrying={knowledgeGraphQuery.isFetching}
                  onRetry={() => {
                    void knowledgeGraphQuery.refetch();
                  }}
                />
              ) : (
                <>
                  <div className="flex items-center gap-4 mb-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg shadow-blue-500/25">
                      <Network className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-500">Knowledge Graph</p>
                      <p className="text-3xl font-bold text-gray-900">
                        {knowledgeGraph?.entities.length ?? 0}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm text-gray-500">
                    Entities with{" "}
                    <span className="font-semibold text-gray-700">
                      {knowledgeGraph?.relations.length ?? 0}
                    </span>{" "}
                    connections
                  </p>
                </>
              )}
            </GlassCard>
          </div>

          {/* Training Form & Jobs */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.2fr,0.8fr]">
            <GlassCard variant="floating" className="p-8">
              <SectionHeader
                icon={Layers}
                title="Add Training Source"
                subtitle="Inject structured knowledge directly into your AI"
                accentColor="indigo"
              />

              <form
                className="space-y-6"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (
                    !sourceFormIsComplete ||
                    (sourceFormRequiresTrainingProvider && !trainingReady)
                  ) {
                    return;
                  }

                  if (sourceForm.source_type === "qa_pair") {
                    await createTrainingSource.mutateAsync({
                      source_type: "qa_pair",
                      title: sourceTitle,
                      question: sourceQuestion,
                      answer: sourceAnswer,
                    });
                  } else if (sourceForm.source_type === "url") {
                    await createTrainingSource.mutateAsync({
                      source_type: "url",
                      title: sourceTitle,
                      url: sourceUrl,
                    });
                  } else {
                    await createTrainingSource.mutateAsync({
                      source_type: "text",
                      title: sourceTitle,
                      content: sourceContent,
                    });
                  }
                  setSourceForm({
                    source_type: "text",
                    title: "",
                    content: "",
                    url: "",
                    question: "",
                    answer: "",
                  });
                }}
              >
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Source Type
                    </label>
                    <Select3D
                      value={sourceForm.source_type}
                      onChange={(v) =>
                        setSourceForm((c) => ({
                          ...c,
                          source_type: v as TrainingSourceCreateType,
                          content: "",
                          url: "",
                          question: "",
                          answer: "",
                        }))
                      }
                      disabled={createTrainingSource.isPending}
                      options={[
                        { value: "text", label: "Text Note" },
                        { value: "url", label: "URL Reference" },
                        { value: "qa_pair", label: "Question & Answer" },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Title
                    </label>
                    <Input3D
                      value={sourceForm.title}
                      onChange={(v) => setSourceForm((c) => ({ ...c, title: v }))}
                      placeholder="E.g., Refund Policy Overview"
                      disabled={sourceFormInputsDisabled}
                    />
                  </div>
                </div>

                {sourceForm.source_type === "qa_pair" ? (
                  <div className="space-y-5">
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-gray-700">
                        Question
                      </label>
                      <Input3D
                        value={sourceForm.question}
                        onChange={(v) => setSourceForm((c) => ({ ...c, question: v }))}
                        placeholder="What is the refund policy?"
                        disabled={sourceFormInputsDisabled}
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-gray-700">
                        Answer
                      </label>
                      <Input3D
                        value={sourceForm.answer}
                        onChange={(v) => setSourceForm((c) => ({ ...c, answer: v }))}
                        placeholder="Our refund policy allows returns within 30 days..."
                        multiline
                        rows={4}
                        disabled={sourceFormInputsDisabled}
                      />
                    </div>
                  </div>
                ) : sourceForm.source_type === "url" ? (
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      URL
                    </label>
                    <Input3D
                      type="url"
                      value={sourceForm.url}
                      onChange={(v) => setSourceForm((c) => ({ ...c, url: v }))}
                      placeholder="https://example.com/reference"
                      disabled={createTrainingSource.isPending}
                    />
                  </div>
                ) : (
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Content
                    </label>
                    <Input3D
                      value={sourceForm.content}
                      onChange={(v) => setSourceForm((c) => ({ ...c, content: v }))}
                      placeholder="Enter the knowledge content you want the AI to learn..."
                      multiline
                      rows={6}
                      disabled={sourceFormInputsDisabled}
                    />
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <Button3D
                    type="submit"
                    variant="primary"
                    icon={Plus}
                    loading={createTrainingSource.isPending}
                    disabled={sourceFormSubmitDisabled}
                  >
                    Add Source
                  </Button3D>
                </div>
              </form>
            </GlassCard>

            <GlassCard variant="elevated" className="p-8">
              <SectionHeader
                icon={Cpu}
                title="Training Jobs"
                subtitle="Embedding and indexing operations"
                accentColor="violet"
              />

              {trainingJobsQuery.isLoading ? (
                <QueryLoadingState
                  title="Loading training jobs"
                  description="Checking embedding and indexing jobs."
                />
              ) : trainingJobsQuery.isError ? (
                <QueryErrorState
                  title="Couldn't load training jobs"
                  description="Training job history could not be retrieved."
                  retryLabel="Retry jobs"
                  isRetrying={trainingJobsQuery.isFetching}
                  onRetry={() => {
                    void trainingJobsQuery.refetch();
                  }}
                />
              ) : trainingJobs.length === 0 ? (
                <EmptyState
                  icon={RefreshCw}
                  title="No training jobs"
                  description="Start a training job after adding or modifying knowledge sources."
                />
              ) : (
                <div className="space-y-4">
                  {trainingJobs.slice(0, 5).map((job) => (
                    <div
                      key={job.id}
                      className="rounded-2xl border border-gray-100 bg-gradient-to-br from-white to-gray-50/50 p-5 shadow-sm"
                    >
                      <div className="mb-3 flex items-start justify-between gap-3">
                        <StatusBadge
                          {...getTrainingJobBadgeState(job.status)}
                        />
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-xs text-gray-400">
                            {formatRelativeTime(job.created_at)}
                          </span>
                          <Button3D
                            variant="secondary"
                            size="sm"
                            icon={Eye}
                            onClick={() => openTrainingJobDetails(job.id)}
                          >
                            Details
                          </Button3D>
                        </div>
                      </div>
                      <ProgressBar3D
                        value={job.embedded_chunks}
                        max={job.total_chunks}
                        color={getTrainingJobProgressColor(job.status)}
                      />
                      <div className="mt-2 flex justify-between text-xs text-gray-500">
                        <span>
                          {job.processed_docs}/{job.total_docs} documents
                        </span>
                        <span>
                          {job.embedded_chunks}/{job.total_chunks} chunks
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </div>

          {/* Documents & Sources Grid */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {/* Training Sources */}
            <GlassCard variant="elevated" className="p-8">
              <SectionHeader
                icon={FileText}
                title="Training Sources"
                subtitle="Manually added knowledge entries"
                accentColor="amber"
              />

              {trainingSourcesQuery.isLoading ? (
                <QueryLoadingState
                  title="Loading training sources"
                  description="Checking manually added knowledge entries."
                />
              ) : trainingSourcesQuery.isError ? (
                <QueryErrorState
                  title="Couldn't load training sources"
                  description="Training sources could not be retrieved."
                  retryLabel="Retry sources"
                  isRetrying={trainingSourcesQuery.isFetching}
                  onRetry={() => {
                    void trainingSourcesQuery.refetch();
                  }}
                />
              ) : trainingSources.length === 0 ? (
                <EmptyState
                  icon={Layers}
                  title="No training sources"
                  description="Add text notes or Q&A pairs to enhance your AI's knowledge."
                />
              ) : (
                <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2">
                  {trainingSources.map((source) => (
                    <div
                      key={source.id}
                      className="group rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition-all hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            <StatusBadge
                              label={source.source_type.replace(/_/g, " ")}
                              status="info"
                              size="sm"
                            />
                            <StatusBadge
                              label={source.status}
                              status={
                                source.status === "active"
                                  ? "success"
                                  : "default"
                              }
                              size="sm"
                            />
                            <StatusBadge
                              label={
                                source.status === "archived"
                                  ? "Archived"
                                  : source.embedded
                                    ? "Embedded"
                                    : "Pending"
                              }
                              status={
                                source.status === "archived"
                                  ? "default"
                                  : source.embedded
                                    ? "success"
                                    : "warning"
                              }
                              size="sm"
                              pulse={
                                source.status === "active" && !source.embedded
                              }
                            />
                          </div>
                          <h4 className="font-semibold text-gray-900 truncate">
                            {source.title}
                          </h4>
                          <p className="mt-1 text-sm text-gray-500 line-clamp-2">
                            {getTrainingSourcePreview(source)}
                          </p>
                          <p className="mt-2 text-xs text-gray-400">
                            {source.chunk_count} chunks - Updated{" "}
                            {formatRelativeTime(source.updated_at)}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1 opacity-0 transition-all group-hover:opacity-100">
                          <button
                            type="button"
                            aria-label={`Edit ${source.title}`}
                            onClick={() => openSourceEditor(source)}
                            disabled={updateTrainingSource.isPending}
                            className="rounded-xl p-2 text-gray-400 transition hover:bg-blue-50 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${source.title}`}
                            onClick={() => requestDeleteSource(source)}
                            disabled={deleteTrainingSource.isPending}
                            className="rounded-xl p-2 text-gray-400 transition hover:bg-rose-50 hover:text-rose-500 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>

            {/* Indexed Documents */}
            <GlassCard variant="elevated" className="p-8">
              <SectionHeader
                icon={Database}
                title="Indexed Documents"
                subtitle="Files available for AI search"
                accentColor="emerald"
              />

              {knowledgeDocsQuery.isLoading ? (
                <QueryLoadingState
                  title="Loading indexed documents"
                  description="Checking files available for AI search."
                />
              ) : knowledgeDocsQuery.isError ? (
                <QueryErrorState
                  title="Couldn't load indexed documents"
                  description="Indexed documents could not be retrieved."
                  retryLabel="Retry documents"
                  isRetrying={knowledgeDocsQuery.isFetching}
                  onRetry={() => {
                    void knowledgeDocsQuery.refetch();
                  }}
                />
              ) : knowledgeDocs.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="No indexed documents"
                  description="Upload files to build your AI's document library."
                />
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2">
                  {knowledgeDocs.slice(0, 10).map((doc: KnowledgeDocument) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between rounded-2xl border border-gray-100 bg-white p-4 shadow-sm transition-all hover:shadow-md"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50">
                          <FileText className="h-5 w-5 text-emerald-600" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-gray-900 truncate">
                            {doc.title}
                          </p>
                          <p className="text-xs text-gray-500">
                            {doc.type || "document"}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs text-gray-400 whitespace-nowrap">
                        {formatDateTime(doc.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </div>

          {/* Knowledge Graph */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {/* Entities */}
            <GlassCard variant="elevated" className="p-8">
              <SectionHeader
                icon={Eye}
                title="Extracted Entities"
                subtitle="Key concepts from your knowledge base"
                accentColor="blue"
              />

              {knowledgeEntitiesQuery.isLoading ? (
                <QueryLoadingState
                  title="Loading entities"
                  description="Checking extracted knowledge concepts."
                />
              ) : knowledgeEntitiesQuery.isError ? (
                <QueryErrorState
                  title="Couldn't load entities"
                  description="Extracted entities could not be retrieved."
                  retryLabel="Retry entities"
                  isRetrying={knowledgeEntitiesQuery.isFetching}
                  onRetry={() => {
                    void knowledgeEntitiesQuery.refetch();
                  }}
                />
              ) : knowledgeEntities.length === 0 ? (
                <EmptyState
                  icon={Network}
                  title="No entities yet"
                  description="Entities will appear as your knowledge base grows."
                />
              ) : (
                <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
                  {knowledgeEntities.slice(0, 10).map((entity) => (
                    <div
                      key={entity.id}
                      className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <h4 className="font-semibold text-gray-900">
                            {entity.name}
                          </h4>
                          <p className="text-xs text-gray-500">
                            {entity.entity_type}
                          </p>
                        </div>
                        <StatusBadge
                          label={`${entity.mentions} mentions`}
                          status="info"
                          size="sm"
                        />
                      </div>
                      {entity.description && (
                        <p className="text-sm text-gray-500 line-clamp-2">
                          {entity.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>

            {/* Relations */}
            <GlassCard variant="elevated" className="p-8">
              <SectionHeader
                icon={Network}
                title="Knowledge Relations"
                subtitle="Connections between entities"
                accentColor="rose"
              />

              {knowledgeGraphQuery.isLoading ? (
                <QueryLoadingState
                  title="Loading relations"
                  description="Checking knowledge graph relationships."
                />
              ) : knowledgeGraphQuery.isError ? (
                <QueryErrorState
                  title="Couldn't load relations"
                  description="Knowledge graph relations could not be retrieved."
                  retryLabel="Retry relations"
                  isRetrying={knowledgeGraphQuery.isFetching}
                  onRetry={() => {
                    void knowledgeGraphQuery.refetch();
                  }}
                />
              ) : !knowledgeGraph?.relations.length ? (
                <EmptyState
                  icon={Network}
                  title="No relations yet"
                  description="Relations will form as your knowledge graph develops."
                />
              ) : (
                <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
                  {knowledgeGraph.relations.slice(0, 8).map((relation) => (
                    <div
                      key={relation.id}
                      className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm"
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <StatusBadge
                          label={relation.relation_type}
                          status="info"
                          size="sm"
                        />
                        <StatusBadge
                          label={`${Math.round(relation.weight * 100)}% strength`}
                          status="warning"
                          size="sm"
                        />
                      </div>
                      <p className="text-sm">
                        <span className="font-medium text-gray-900">
                          {relation.source_name}
                        </span>
                        <ChevronRight className="inline h-4 w-4 mx-1 text-gray-400" />
                        <span className="font-medium text-gray-900">
                          {relation.target_name}
                        </span>
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Recent Searches */}
              <div className="mt-6 pt-6 border-t border-gray-100">
                <h4 className="text-sm font-semibold text-gray-700 mb-3">
                  Recent Searches
                </h4>
                {knowledgeAnalyticsQuery.isLoading ? (
                  <div className="flex items-center gap-2 rounded-xl bg-gray-50 p-3 text-sm text-gray-500">
                    <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                    Loading search history...
                  </div>
                ) : knowledgeAnalyticsQuery.isError ? (
                  <div className="rounded-xl border border-rose-100 bg-rose-50 p-3">
                    <p className="text-sm font-semibold text-rose-900">
                      Couldn't load search history
                    </p>
                    <div className="mt-3">
                      <Button3D
                        variant="secondary"
                        size="sm"
                        icon={RefreshCw}
                        loading={knowledgeAnalyticsQuery.isFetching}
                        onClick={() => {
                          void knowledgeAnalyticsQuery.refetch();
                        }}
                      >
                        Retry searches
                      </Button3D>
                    </div>
                  </div>
                ) : knowledgeAnalytics?.recent.length ? (
                  <div className="space-y-2">
                    {knowledgeAnalytics.recent.slice(0, 5).map((search) => (
                      <div
                        key={search.id}
                        className="rounded-xl bg-gray-50 p-3"
                      >
                        <p className="text-sm text-gray-700 truncate">
                          {search.query}
                        </p>
                        <div className="mt-1 flex items-center gap-3 text-xs text-gray-500">
                          <span>{search.result_count} results</span>
                          <span>{search.response_time_ms}ms</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">
                    Search history will appear here.
                  </p>
                )}
              </div>
            </GlassCard>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // CHAT TAB
  // ============================================================================
  return (
    <div className={assistantShellClass}>
      {renamingConversation && (
        <AssistantModal
          title="Rename Conversation"
          description="Update the saved title for this assistant thread."
          onClose={closeRenameConversation}
          closeDisabled={renameConversation.isPending}
          footer={
            <>
              <Button3D
                variant="secondary"
                onClick={closeRenameConversation}
                disabled={renameConversation.isPending}
              >
                Cancel
              </Button3D>
              <Button3D
                variant="primary"
                icon={Pencil}
                loading={renameConversation.isPending}
                disabled={!renameTitle.trim()}
                onClick={handleSaveConversationRename}
              >
                Save Title
              </Button3D>
            </>
          }
        >
          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Conversation Title
            </label>
            <Input3D
              value={renameTitle}
              disabled={renameConversation.isPending}
              onChange={(value) => {
                setRenameTitle(value);
                if (renameError) {
                  setRenameError("");
                }
              }}
              placeholder="Conversation title"
            />
          </div>
          {renameError && (
            <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
              <p className="text-sm text-rose-700">{renameError}</p>
            </div>
          )}
        </AssistantModal>
      )}

      <ConfirmModal
        isOpen={Boolean(conversationToDelete)}
        title="Delete conversation"
        message={`Delete "${conversationToDelete?.title || "this conversation"}"? This removes the saved thread and messages.${conversationDeleteError ? ` Last error: ${conversationDeleteError}` : ""}`}
        confirmLabel="Delete Conversation"
        loading={deleteConversation.isPending}
        onConfirm={() => {
          void handleConfirmDeleteConversation();
        }}
        onCancel={cancelDeleteConversation}
      />

      {/* Background Pattern */}
      <div className={assistantBackgroundPatternClass} />

      <div className="relative z-10 flex min-h-0 min-w-0 flex-1 gap-6 overflow-hidden p-6 lg:p-8">
        {/* Sidebar */}
        <GlassCard
          variant="elevated"
          className="flex min-h-0 w-80 shrink-0 flex-col p-5"
        >
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg shadow-blue-500/25">
                <MessageSquare className="h-5 w-5 text-white" />
              </div>
              <span className="font-bold text-gray-900">Conversations</span>
            </div>
            <Button3D
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={handleNewChat}
            >
              New
            </Button3D>
          </div>

          {/* Search */}
          <div className="relative mb-4">
            <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conversations..."
              className="w-full rounded-xl bg-gray-100 py-2.5 pe-4 ps-10 text-sm outline-none transition focus:bg-white focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {/* Conversations List */}
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
            {conversationsQuery.isLoading ? (
              <QueryLoadingState
                title="Loading conversations"
                description="Checking your saved assistant threads."
              />
            ) : conversationsQuery.isError ? (
              <QueryErrorState
                title="Couldn't load conversations"
                description="Saved assistant threads could not be retrieved."
                retryLabel="Retry conversations"
                isRetrying={conversationsQuery.isFetching}
                onRetry={() => {
                  void conversationsQuery.refetch();
                }}
              />
            ) : filteredConversations.length === 0 ? (
              <div className="py-12 text-center">
                <MessageSquare className="mx-auto h-10 w-10 text-gray-300" />
                <p className="mt-3 text-sm text-gray-500">
                  {searchQuery ? "No matching conversations" : "No conversations yet"}
                </p>
              </div>
            ) : (
              filteredConversations.map((conversation) => (
                <div
                  key={conversation.id}
                  className={`
                    group relative rounded-2xl p-4 cursor-pointer transition-all
                    ${
                      conversation.id === conversationId
                        ? "bg-blue-50 border-2 border-blue-200 shadow-sm"
                        : "bg-white border border-gray-100 hover:border-gray-200 hover:shadow-sm"
                    }
                  `}
                  onClick={() => openConversation(conversation)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p
                        className={`font-medium truncate ${
                          conversation.id === conversationId
                            ? "text-blue-900"
                            : "text-gray-900"
                        }`}
                      >
                        {conversation.title || "Untitled conversation"}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {formatRelativeTime(conversation.updated_at)}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete ${conversation.title || "conversation"}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        requestDeleteConversation(conversation);
                      }}
                      className="rounded-lg p-1.5 text-gray-400 opacity-0 transition hover:bg-rose-50 hover:text-rose-500 group-hover:opacity-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </GlassCard>

        {/* Main Chat Area */}
        <GlassCard
          variant="floating"
          className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
        >
          {/* Chat Header */}
          <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 shadow-lg shadow-violet-500/25">
                <Bot className="h-6 w-6 text-white" />
              </div>
              <div>
                <h2 className="font-bold text-gray-900">
                  {activeConversation?.title || "AI Assistant"}
                </h2>
                <p className="text-sm text-gray-500">
                  Your intelligent workspace companion
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {activeConversation && (
                <>
                  <button
                    type="button"
                    aria-label="Rename conversation"
                    onClick={() => openRenameConversation(activeConversation)}
                    className="rounded-xl p-2.5 text-gray-500 transition hover:bg-gray-100"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Export conversation"
                    onClick={() =>
                      handleExportConversation(
                        activeConversation.id,
                        activeConversation.title || "conversation"
                      )
                    }
                    className="rounded-xl p-2.5 text-gray-500 transition hover:bg-gray-100"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                </>
              )}
              {provider && (
                <StatusBadge
                  label={`${provider.provider}:${provider.model}`}
                  status="info"
                />
              )}
              <StatusBadge
                label={providerStatusBadge.label}
                status={providerStatusBadge.status}
                pulse={providerStatusBadge.pulse}
              />
            </div>
          </div>

          {/* Messages */}
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-6">
            {conversationId && messagesQuery.isLoading ? (
              <QueryLoadingState
                title="Loading messages"
                description="Checking this conversation's message history."
              />
            ) : conversationId && messagesQuery.isError ? (
              <QueryErrorState
                title="Couldn't load messages"
                description="This conversation's messages could not be retrieved."
                retryLabel="Retry messages"
                isRetrying={messagesQuery.isFetching}
                onRetry={() => {
                  void messagesQuery.refetch();
                }}
              />
            ) : (
              messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${
                  message.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`
                    max-w-[80%] rounded-3xl p-5
                    ${
                      message.role === "user"
                        ? "bg-gradient-to-br from-blue-500 via-blue-600 to-blue-700 text-white shadow-lg shadow-blue-500/20"
                        : "bg-white border border-gray-100 text-gray-800 shadow-md"
                    }
                  `}
                >
                  {/* Message Header */}
                  <div className="flex items-center gap-2 mb-3">
                    {message.role === "user" ? (
                      <MessageSquare className="h-4 w-4" />
                    ) : (
                      <Bot className="h-4 w-4 text-violet-500" />
                    )}
                    <span
                      className={`text-xs font-semibold uppercase tracking-wide ${
                        message.role === "user"
                          ? "text-blue-100"
                          : "text-gray-500"
                      }`}
                    >
                      {message.role === "user" ? "You" : "AI Assistant"}
                    </span>
                  </div>

                  {/* Message Content */}
                  {message.role === "assistant" ? (
                    <div className="prose prose-sm max-w-none prose-p:text-gray-700 prose-headings:text-gray-900 prose-strong:text-gray-900 prose-li:text-gray-700">
                      <ReactMarkdown>
                        {message.content || (isStreaming ? "Thinking..." : "")}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">
                      {message.content}
                    </p>
                  )}

                  {/* Attachment */}
                  {message.attachment && (
                    <div
                      className={`
                        mt-4 rounded-2xl p-4
                        ${
                          message.role === "user"
                            ? "bg-blue-400/30 border border-blue-300/30"
                            : "bg-gray-50 border border-gray-100"
                        }
                      `}
                    >
                      <div className="flex items-start gap-3">
                        <Paperclip
                          className={`h-4 w-4 mt-0.5 ${
                            message.role === "user"
                              ? "text-blue-100"
                              : "text-gray-500"
                          }`}
                        />
                        <div>
                          <p
                            className={`font-medium text-sm ${
                              message.role === "user" ? "" : "text-gray-900"
                            }`}
                          >
                            {message.attachment.name}
                          </p>
                          <p
                            className={`text-xs mt-1 ${
                              message.role === "user"
                                ? "text-blue-100"
                                : "text-gray-500"
                            }`}
                          >
                            {message.attachment.type} -{" "}
                            {(message.attachment.size / 1024).toFixed(1)} KB
                          </p>
                          {message.attachment.url && (
                            <a
                              href={message.attachment.url}
                              target="_blank"
                              rel="noreferrer"
                              className={`
                                inline-flex items-center gap-1 mt-2 text-xs font-medium
                                ${
                                  message.role === "user"
                                    ? "text-white"
                                    : "text-blue-600"
                                }
                              `}
                            >
                              <Link2 className="h-3 w-3" />
                              Open file
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Citations */}
                  {message.role === "assistant" && message.citations?.length ? (
                    <div className="mt-4 rounded-2xl bg-gray-50 border border-gray-100 p-4 space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {message.confidence && (
                          <StatusBadge
                            label={`${message.confidence.level} confidence`}
                            status={
                              message.confidence.level === "high"
                                ? "success"
                                : message.confidence.level === "medium"
                                  ? "warning"
                                  : "error"
                            }
                            size="sm"
                          />
                        )}
                        {message.searchMethod && (
                          <StatusBadge
                            label={message.searchMethod}
                            status="info"
                            size="sm"
                          />
                        )}
                      </div>
                      {message.citations.map((citation) => (
                        <div
                          key={`${message.id}-${citation.index}`}
                          className="rounded-xl bg-white border border-gray-100 p-3"
                        >
                          <p className="text-xs font-semibold text-gray-500 mb-1">
                            Source {citation.index}
                          </p>
                          <p className="text-sm font-medium text-gray-900">
                            {citation.title}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">
                            {citation.snippet}
                          </p>
                        </div>
                      ))}
                      {message.confidence?.reason && (
                        <p className="text-xs text-gray-500 pt-2 border-t border-gray-100">
                          {message.confidence.reason}
                        </p>
                      )}
                    </div>
                  ) : null}

                  {/* Feedback */}
                  {message.role === "assistant" && conversationId && (
                    <div className="mt-4 flex items-center gap-2">
                      <button
                        type="button"
                        data-testid="individual-assistant-feedback-positive"
                        onClick={() => handleFeedback(message.id, "up")}
                        disabled={submitFeedback.isPending}
                        className={`
                          rounded-xl px-3 py-2 text-xs font-medium transition
                          flex items-center gap-1.5
                          ${
                            feedbackByMessageId[message.id] === "up"
                              ? "bg-emerald-100 text-emerald-700 border border-emerald-200"
                              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                          }
                        `}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        Helpful
                      </button>
                      <button
                        type="button"
                        data-testid="individual-assistant-feedback-negative"
                        onClick={() => handleFeedback(message.id, "down")}
                        disabled={submitFeedback.isPending}
                        className={`
                          rounded-xl px-3 py-2 text-xs font-medium transition
                          flex items-center gap-1.5
                          ${
                            feedbackByMessageId[message.id] === "down"
                              ? "bg-rose-100 text-rose-700 border border-rose-200"
                              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                          }
                        `}
                      >
                        <ThumbsDown className="h-3.5 w-3.5" />
                        Needs work
                      </button>
                    </div>
                  )}

                  {/* Timestamp */}
                  <p
                    className={`mt-3 text-xs ${
                      message.role === "user" ? "text-blue-200" : "text-gray-400"
                    }`}
                  >
                    {formatRelativeTime(message.created_at)}
                  </p>
                </div>
              </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="border-t border-gray-100 bg-gradient-to-b from-white to-gray-50/50 p-6">
            {(!chatReady || isProviderStarting) && (
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3">
                <div className="flex min-w-0 items-start gap-3">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <div>
                    <p className="text-sm font-semibold text-amber-900">
                      AI chat unavailable
                    </p>
                    <p className="mt-1 text-sm text-amber-800">
                      {providerStatusMessage}
                    </p>
                    {provider?.manualCommand && (
                      <p className="mt-2 text-xs font-medium text-amber-700">
                        Run: <code>{provider.manualCommand}</code>
                      </p>
                    )}
                  </div>
                </div>
                {providerQuery.isError ? (
                  <Button3D
                    variant="secondary"
                    size="sm"
                    icon={RefreshCw}
                    loading={providerQuery.isFetching}
                    onClick={providerQueryStatus.onRetry}
                  >
                    Retry provider
                  </Button3D>
                ) : canAttemptProviderStart ? (
                  <Button3D
                    variant="secondary"
                    size="sm"
                    icon={RefreshCw}
                    onClick={handleStartProvider}
                    loading={startProvider.isPending}
                  >
                    Start Ollama
                  </Button3D>
                ) : null}
              </div>
            )}

            {/* Error */}
            {streamError && (
              <div
                data-testid="individual-assistant-stream-error"
                className="mb-4 flex items-center gap-3 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3"
              >
                <AlertCircle className="h-5 w-5 text-rose-500 shrink-0" />
                <p className="text-sm text-rose-700">{streamError}</p>
              </div>
            )}

            {speechError && (
              <div
                data-testid="individual-assistant-speech-error"
                className="mb-4 flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3"
              >
                <AlertCircle className="h-5 w-5 shrink-0 text-rose-500" />
                <p className="text-sm text-rose-700">{speechError}</p>
              </div>
            )}

            {/* Selected File */}
            {selectedFile && (
              <div className="mb-4 flex items-center justify-between rounded-2xl bg-blue-50 border border-blue-200 px-4 py-3">
                <div className="flex items-center gap-3">
                  <Paperclip className="h-5 w-5 text-blue-600" />
                  <div>
                    <p className="text-sm font-medium text-blue-900">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-blue-600">
                      {(selectedFile.size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Remove selected file"
                  onClick={() => setSelectedFile(null)}
                  className="rounded-xl p-2 text-blue-600 hover:bg-blue-100"
                >
                  <XCircle className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Hidden File Input */}
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.doc,.docx,.txt,.csv,.md,image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setSelectedFile(file);
                e.target.value = "";
              }}
            />

            {/* Input Row */}
            <div className="flex items-end gap-4">
              {/* Attach Button */}
              <button
                type="button"
                aria-label="Attach file"
                onClick={() => fileInputRef.current?.click()}
                disabled={attachmentDisabled}
                className="
                  flex h-12 w-12 items-center justify-center rounded-2xl
                  bg-gray-100 text-gray-600
                  transition hover:bg-gray-200
                  disabled:cursor-not-allowed disabled:opacity-50
                  shrink-0
                "
              >
                <Paperclip className="h-5 w-5" />
              </button>

              {/* Text Input */}
              <div className="flex-1 relative">
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask anything about your documents, data, or workspace..."
                  rows={3}
                  className="
                    w-full rounded-2xl
                    bg-gradient-to-b from-gray-50 to-white
                    border border-gray-200
                    shadow-[inset_0_2px_4px_rgba(0,0,0,0.04),0_1px_2px_rgba(255,255,255,0.8)]
                    px-5 py-4 pe-14 text-sm text-gray-900
                    placeholder:text-gray-400
                    outline-none transition-all duration-200
                    focus:border-blue-400 focus:ring-4 focus:ring-blue-50
                    resize-none
                  "
                />
                <div className="absolute bottom-3 end-3 flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={isListening ? "Stop voice input" : "Start voice input"}
                    disabled={attachmentDisabled}
                    onClick={handleVoiceInput}
                    className={`rounded-xl p-2 transition ${
                      isListening
                        ? "bg-blue-100 text-blue-700"
                        : "text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                    } disabled:cursor-not-allowed disabled:opacity-50`}
                    title={isListening ? "Stop voice input" : "Start voice input"}
                  >
                    <Mic className={`h-4 w-4 ${isListening ? "animate-pulse" : ""}`} />
                  </button>
                </div>
              </div>

              {/* Send Button */}
              <Button3D
                variant="primary"
                size="lg"
                icon={isStreaming ? Loader2 : Send}
                onClick={handleSend}
                disabled={sendDisabled}
                className={isStreaming ? "[&_svg]:animate-spin" : ""}
              >
                {isStreaming ? "Sending" : "Send"}
              </Button3D>
            </div>

            {/* Quick Actions */}
            <div className="mt-4 flex items-center gap-2">
              <span className="text-xs text-gray-400">Quick actions:</span>
              {["Summarize my documents", "Search for...", "Explain..."].map((action) => (
                <button
                  type="button"
                  key={action}
                  onClick={() => setInput(action)}
                  className="rounded-xl bg-gray-100 px-3 py-1.5 text-xs text-gray-600 transition hover:bg-gray-200"
                >
                  {action}
                </button>
              ))}
            </div>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
