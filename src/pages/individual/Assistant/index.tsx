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
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import ReactMarkdown from "react-markdown";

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
  useIndividualTrainingSources,
  useRenameIndividualConversation,
  useStartIndividualAIProvider,
  useSubmitIndividualAssistantFeedback,
  useStartIndividualTrainingJob,
} from "../../../hooks/individual";
import type { IndividualAIProviderInfo } from "../../../hooks/individual";
import type {
  AssistantFeedbackRating,
  IndividualAssistantAttachment,
  IndividualAssistantCitation,
  IndividualAssistantConfidence,
  IndividualChatMessage,
} from "../../../types/individual";
import { individualQueryKeys } from "../../../types/individual";
import { formatDateTime, formatRelativeTime } from "../ui";

// Types
type AssistantTab = "chat" | "knowledge";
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
const getTab = (): AssistantTab => {
  const slug = window.location.pathname.split("/").filter(Boolean)[2];
  return slug === "knowledge" ? "knowledge" : "chat";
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
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));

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

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function IndividualAssistantPage() {
  const tab = getTab();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Data fetching hooks
  const { data: conversations = [] } = useIndividualConversations();
  const { data: provider } = useIndividualAIProvider();
  const startProvider = useStartIndividualAIProvider();
  const deleteConversation = useDeleteIndividualConversation();
  const renameConversation = useRenameIndividualConversation();
  const exportConversation = useExportIndividualConversation();
  const submitFeedback = useSubmitIndividualAssistantFeedback();
  const { data: knowledgeStats } = useIndividualKnowledgeStats();
  const { data: trainingSources = [] } = useIndividualTrainingSources();
  const { data: trainingJobs = [] } = useIndividualTrainingJobs();
  const { data: knowledgeDocs = [] } = useIndividualKnowledgeDocuments();
  const { data: feedbackSummary } = useIndividualAssistantFeedbackSummary();
  const { data: knowledgeEntities = [] } = useIndividualKnowledgeEntities();
  const { data: knowledgeGraph } = useIndividualKnowledgeGraph();
  const { data: knowledgeAnalytics } = useIndividualKnowledgeAnalytics();
  const createTrainingSource = useCreateIndividualTrainingSource();
  const deleteTrainingSource = useDeleteIndividualTrainingSource();
  const startTrainingJob = useStartIndividualTrainingJob();

  // State
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [feedbackByMessageId, setFeedbackByMessageId] = useState<
    Record<string, AssistantFeedbackRating>
  >({});
  const { data: loadedMessages } = useIndividualConversationMessages(conversationId);
  const { isStreaming, stream, streamWithFile, abort } = useConciergeStream();
  const [messages, setMessages] = useState<ChatUiMessage[]>([initialAssistantMessage]);
  const [input, setInput] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [streamError, setStreamError] = useState("");
  const [sourceForm, setSourceForm] = useState({
    source_type: "text" as "text" | "qa_pair",
    title: "",
    content: "",
    question: "",
    answer: "",
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [hasAttemptedAutoStart, setHasAttemptedAutoStart] = useState(false);

  // Effects
  useEffect(() => {
    if (!isStreaming) {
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

  // Computed values
  const isProviderStarting =
    startProvider.isPending || provider?.providerStatus === "starting";
  const providerReady = provider?.ready ?? false;
  const chatReady = providerReady && (provider?.capabilities.chat ?? false);
  const trainingReady =
    providerReady && (provider?.capabilities.training ?? false);
  const providerStatusBadge = getProviderStatusBadge(
    provider,
    isStreaming,
    isProviderStarting
  );
  const providerStatusMessage =
    provider?.statusMessage ||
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
    setConversationId(null);
    setMessages([initialAssistantMessage]);
    setInput("");
    setSelectedFile(null);
    setStreamError("");
    setFeedbackByMessageId({});
  }, [abort]);

  const handleDeleteConversation = useCallback(
    async (id: string) => {
      if (!window.confirm("Delete this conversation?")) return;
      await deleteConversation.mutateAsync(id);
      if (conversationId === id) {
        handleNewChat();
      }
    },
    [conversationId, deleteConversation, handleNewChat]
  );

  const handleStartProvider = useCallback(() => {
    setHasAttemptedAutoStart(true);
    startProvider.mutate();
  }, [startProvider]);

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
          }
          queryClient.invalidateQueries({
            queryKey: individualQueryKeys.assistantConversations(),
          });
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
        queryClient.invalidateQueries({
          queryKey: individualQueryKeys.assistantConversations(),
        });
        if (resolvedConversationId) {
          queryClient.invalidateQueries({
            queryKey: individualQueryKeys.assistantMessages(resolvedConversationId),
          });
        }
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
  ]);

  const handleRenameConversation = useCallback(
    async (id: string, currentTitle: string) => {
      const nextTitle = window.prompt("Rename conversation", currentTitle)?.trim();
      if (!nextTitle || nextTitle === currentTitle) return;
      await renameConversation.mutateAsync({ id, title: nextTitle });
    },
    [renameConversation]
  );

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
                {canAttemptProviderStart && (
                  <Button3D
                    variant="secondary"
                    icon={RefreshCw}
                    onClick={handleStartProvider}
                    loading={startProvider.isPending}
                  >
                    Start Ollama
                  </Button3D>
                )}
              </div>
            </GlassCard>
          )}

          {/* Metrics */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
            <MetricCard3D
              icon={Brain}
              label="Documents"
              value={knowledgeStats?.totalDocs ?? knowledgeDocs.length}
              hint="Indexed knowledge files"
              accentColor="blue"
              trend="up"
              trendValue="+8%"
            />
            <MetricCard3D
              icon={Sparkles}
              label="Embeddings"
              value={knowledgeStats?.embeddedChunks ?? 0}
              hint="AI-searchable fragments"
              accentColor="violet"
              trend="up"
              trendValue="+15%"
            />
            <MetricCard3D
              icon={Database}
              label="Sources"
              value={knowledgeStats?.trainingSources ?? trainingSources.length}
              hint="Manual training entries"
              accentColor="emerald"
              trend="stable"
            />
            <MetricCard3D
              icon={Target}
              label="Coverage"
              value={`${knowledgeStats?.embeddingCoverage ?? 0}%`}
              hint="Knowledge base utilization"
              accentColor="amber"
              trend="up"
              trendValue="+5%"
            />
          </div>

          {/* Analytics Row */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <GlassCard variant="elevated" className="p-6">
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
            </GlassCard>

            <GlassCard variant="elevated" className="p-6">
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
            </GlassCard>

            <GlassCard variant="elevated" className="p-6">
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
                  if (!trainingReady) return;
                  if (sourceForm.source_type === "qa_pair") {
                    await createTrainingSource.mutateAsync({
                      source_type: "qa_pair",
                      title: sourceForm.title,
                      question: sourceForm.question,
                      answer: sourceForm.answer,
                    });
                  } else {
                    await createTrainingSource.mutateAsync({
                      source_type: "text",
                      title: sourceForm.title,
                      content: sourceForm.content,
                    });
                  }
                  setSourceForm({
                    source_type: "text",
                    title: "",
                    content: "",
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
                          source_type: v as "text" | "qa_pair",
                        }))
                      }
                      disabled={!trainingReady}
                      options={[
                        { value: "text", label: "Text Note" },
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
                      disabled={!trainingReady}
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
                        disabled={!trainingReady}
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
                        disabled={!trainingReady}
                      />
                    </div>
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
                      disabled={!trainingReady}
                    />
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <Button3D
                    type="submit"
                    variant="primary"
                    icon={Plus}
                    loading={createTrainingSource.isPending}
                    disabled={!trainingReady}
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

              {trainingJobs.length === 0 ? (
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
                      <div className="flex items-center justify-between mb-3">
                        <StatusBadge
                          label={job.status}
                          status={
                            job.status === "completed"
                              ? "success"
                              : job.status === "failed"
                                ? "error"
                                : "processing"
                          }
                          pulse={job.status === "processing"}
                        />
                        <span className="text-xs text-gray-400">
                          {formatRelativeTime(job.created_at)}
                        </span>
                      </div>
                      <ProgressBar3D
                        value={job.embedded_chunks}
                        max={job.total_chunks}
                        color={job.status === "completed" ? "emerald" : "blue"}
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

              {trainingSources.length === 0 ? (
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
                          <div className="flex items-center gap-2 mb-2">
                            <StatusBadge
                              label={source.source_type.replace(/_/g, " ")}
                              status="info"
                              size="sm"
                            />
                            <StatusBadge
                              label={source.embedded ? "Embedded" : "Pending"}
                              status={source.embedded ? "success" : "warning"}
                              size="sm"
                              pulse={!source.embedded}
                            />
                          </div>
                          <h4 className="font-semibold text-gray-900 truncate">
                            {source.title}
                          </h4>
                          <p className="mt-1 text-sm text-gray-500 line-clamp-2">
                            {source.content || source.question || source.answer}
                          </p>
                        </div>
                        <button
                          onClick={() => {
                            if (window.confirm("Delete this source?")) {
                              deleteTrainingSource.mutate(source.id);
                            }
                          }}
                          className="rounded-xl p-2 text-gray-400 opacity-0 transition-all hover:bg-rose-50 hover:text-rose-500 group-hover:opacity-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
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

              {knowledgeDocs.length === 0 ? (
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

              {knowledgeEntities.length === 0 ? (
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

              {!knowledgeGraph?.relations.length ? (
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
                {knowledgeAnalytics?.recent.length ? (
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
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conversations..."
              className="w-full rounded-xl bg-gray-100 pl-10 pr-4 py-2.5 text-sm outline-none transition focus:bg-white focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {/* Conversations List */}
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
            {filteredConversations.length === 0 ? (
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
                  onClick={() => setConversationId(conversation.id)}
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
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDeleteConversation(conversation.id);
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
                    onClick={() =>
                      handleRenameConversation(
                        activeConversation.id,
                        activeConversation.title || "Untitled"
                      )
                    }
                    className="rounded-xl p-2.5 text-gray-500 transition hover:bg-gray-100"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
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
            {messages.map((message) => (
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
                            {message.attachment.type} ·{" "}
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
            ))}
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
                {canAttemptProviderStart && (
                  <Button3D
                    variant="secondary"
                    size="sm"
                    icon={RefreshCw}
                    onClick={handleStartProvider}
                    loading={startProvider.isPending}
                  >
                    Start Ollama
                  </Button3D>
                )}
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
                    px-5 py-4 pr-14 text-sm text-gray-900
                    placeholder:text-gray-400
                    outline-none transition-all duration-200
                    focus:border-blue-400 focus:ring-4 focus:ring-blue-50
                    resize-none
                  "
                />
                <div className="absolute right-3 bottom-3 flex items-center gap-2">
                  <button
                    className="rounded-xl p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100"
                    title="Voice input"
                  >
                    <Mic className="h-4 w-4" />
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
