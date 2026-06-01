import { AlertTriangle, RefreshCcw } from "lucide-react";
import type { ElementType, ReactNode } from "react";
import i18n from "../../lib/i18n";

export const PROVIDER_THEME_PRESET = {
  primary: "#2f9fb4",
  primaryGlow: "rgba(47, 159, 180, 0.22)",
  pageBg: "#eef4fa",
  headerBg: "rgba(255, 255, 255, 0.55)",
  sidebarBg: "rgba(255, 255, 255, 0.5)",
  sidebarAccent: "rgba(22, 45, 74, 0.85)",
  text: "#0f172a",
  textMuted: "#64748b",
  border: "rgba(148, 163, 184, 0.22)",
  glassBorder: "rgba(255, 255, 255, 0.6)",
  glassShadow: "0 8px 32px 0 rgba(31, 38, 135, 0.05)",
  subnavBg: "#1e3a5f",
  subnavText: "#ffffff",
  footerBg: "#ffffff",
  footerText: "#6b7280",
  accent: "#c7a96f",
  chrome: "#e7edf5",
};

const toneClasses: Record<string, string> = {
  cyan: "from-[#dff3f6] via-[#f3fbfc] to-white text-slate-950",
  gold: "from-[#f7edd9] via-[#fff8ee] to-white text-slate-950",
  rose: "from-[#fde5df] via-[#fff5f2] to-white text-slate-950",
  emerald: "from-[#e1f4e7] via-[#f3fbf6] to-white text-slate-950",
  violet: "from-[#e8e7ff] via-[#f7f7ff] to-white text-slate-950",
};

function getProviderLocale(): string {
  return i18n.resolvedLanguage || i18n.language || "en";
}

function getNotAvailableLabel(): string {
  return i18n.t("provider.common.notAvailable", { defaultValue: "N/A" });
}

function getUnknownLabel(): string {
  return i18n.t("provider.common.unknown", { defaultValue: "Unknown" });
}

function normalizeTranslationToken(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function humanizeProviderToken(value: string): string {
  return value
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function translateProviderToken(
  group: string,
  value: string | null | undefined,
): string {
  if (!value || value.trim().length === 0) {
    return getUnknownLabel();
  }

  const normalized = normalizeTranslationToken(value);
  const translationKey = `provider.${group}.${normalized}`;
  if (i18n.exists(translationKey)) {
    return i18n.t(translationKey, { defaultValue: value });
  }

  return humanizeProviderToken(value);
}

function parseDateValue(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function PageLoader() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-cyan-200/60 border-t-cyan-400" />
    </div>
  );
}

export function PageErrorState({
  title,
  description,
  onRetry,
}: {
  title: string;
  description: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex h-full w-full items-center justify-center px-4">
      <div className="w-full max-w-xl">
        <EmptyState
          icon={AlertTriangle}
          title={title}
          description={description}
          action={
            onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="mt-4 inline-flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-2.5 text-sm font-medium text-[var(--app-text)] shadow-[0_10px_24px_rgba(15,23,42,0.06)] transition hover:bg-slate-50"
              >
                <RefreshCcw className="h-4 w-4" />
                {i18n.t("provider.common.retry", { defaultValue: "Retry" })}
              </button>
            ) : null
          }
        />
      </div>
    </div>
  );
}

export function InlineLoadingState({
  label,
}: {
  label?: string;
}) {
  return (
    <div className="flex min-h-[180px] flex-col items-center justify-center gap-3 rounded-[1.5rem] border border-dashed border-slate-200/80 bg-white/70 px-6 py-8 text-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-cyan-200/60 border-t-cyan-400" />
      {label ? (
        <p className="text-sm text-[var(--app-text-muted)]">{label}</p>
      ) : null}
    </div>
  );
}

export function InlineErrorState({
  title,
  description,
  onRetry,
}: {
  title: string;
  description: string;
  onRetry?: () => void;
}) {
  return (
    <EmptyState
      icon={AlertTriangle}
      title={title}
      description={description}
      action={
        onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 inline-flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-2.5 text-sm font-medium text-[var(--app-text)] shadow-[0_10px_24px_rgba(15,23,42,0.06)] transition hover:bg-slate-50"
          >
            <RefreshCcw className="h-4 w-4" />
            {i18n.t("provider.common.retry", { defaultValue: "Retry" })}
          </button>
        ) : null
      }
    />
  );
}

export function SectionCard({
  title,
  subtitle,
  action,
  children,
  className = "",
  headerClassName = "",
  titleClassName = "",
  subtitleClassName = "",
  actionClassName = "",
  bodyClassName = "",
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  headerClassName?: string;
  titleClassName?: string;
  subtitleClassName?: string;
  actionClassName?: string;
  bodyClassName?: string;
}) {
  return (
    <section
      className={`glass-panel motion-panel rounded-[2rem] border border-slate-200/80 bg-linear-to-b from-white via-slate-50 to-slate-100/95 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_18px_42px_rgba(15,23,42,0.08)] ${className}`}
    >
      <div
        className={`mb-4 flex items-start justify-between gap-3 ${headerClassName}`}
      >
        <div>
          <h2
            className={`text-sm font-semibold tracking-[0.22em] text-[var(--app-text)] uppercase ${titleClassName}`}
          >
            {title}
          </h2>
          {subtitle ? (
            <p
              className={`mt-1 text-sm text-[var(--app-text-muted)] ${subtitleClassName}`}
            >
              {subtitle}
            </p>
          ) : null}
        </div>
        {action ? <div className={actionClassName}>{action}</div> : null}
      </div>
      {bodyClassName ? <div className={bodyClassName}>{children}</div> : children}
    </section>
  );
}

export function MetricCard({
  label,
  value,
  meta,
  icon: Icon,
  tone = "cyan",
  onClick,
}: {
  label: string;
  value: ReactNode;
  meta?: ReactNode;
  icon: ElementType;
  tone?: keyof typeof toneClasses;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`motion-panel relative overflow-hidden rounded-[2rem] border border-slate-200/80 bg-linear-to-br p-5 text-start shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_18px_42px_rgba(15,23,42,0.08)] ${toneClasses[tone]} ${onClick ? "cursor-pointer hover:-translate-y-0.5" : "cursor-default"}`}
    >
      <div className="absolute inset-y-0 inset-e-0 w-24 bg-white/70 blur-2xl" />
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.24em] uppercase opacity-75">
            {label}
          </p>
          <div className="mt-3 text-3xl font-semibold tracking-tight">
            {value}
          </div>
          {meta ? (
            <div className="mt-2 text-sm font-medium opacity-80">{meta}</div>
          ) : null}
        </div>
        <div className="rounded-2xl bg-white/75 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_10px_22px_rgba(15,23,42,0.06)] backdrop-blur-sm">
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </button>
  );
}

export function StatusBadge({
  status,
  className = "",
}: {
  status: string | null | undefined;
  className?: string;
}) {
  const normalized = (status || "unknown").toLowerCase();
  const tone =
    normalized === "active" || normalized === "paid" || normalized === "resolved"
      ? "bg-emerald-500/12 text-emerald-700 ring-emerald-200"
      : normalized === "trial" || normalized === "open" || normalized === "generated"
        ? "bg-cyan-500/12 text-cyan-700 ring-cyan-200"
        : normalized === "suspended" ||
            normalized === "warning" ||
            normalized === "pending"
          ? "bg-amber-500/12 text-amber-700 ring-amber-200"
          : normalized === "cancelled" ||
              normalized === "failed" ||
              normalized === "error" ||
              normalized === "past_due" ||
              normalized === "overdue"
            ? "bg-rose-500/12 text-rose-700 ring-rose-200"
            : "bg-slate-500/10 text-slate-600 ring-slate-200";

  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-[10px] font-semibold tracking-[0.18em] uppercase ring-1 ${tone} ${className}`}
    >
      {translateProviderToken("status", status)}
    </span>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: ElementType;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center rounded-[2rem] border border-dashed border-slate-200/80 bg-linear-to-b from-slate-50 to-white px-6 py-10 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.98)]">
      <div className="mb-4 rounded-full bg-white p-4 shadow-[0_10px_24px_rgba(15,23,42,0.06)]">
        <Icon className="h-6 w-6 text-[var(--app-primary)]" />
      </div>
      <h3 className="text-lg font-semibold text-[var(--app-text)]">{title}</h3>
      <p className="mt-2 max-w-md text-sm text-[var(--app-text-muted)]">
        {description}
      </p>
      {action}
    </div>
  );
}

export const formatCurrency = (
  value: number | null | undefined,
  currency = "USD",
) =>
  new Intl.NumberFormat(getProviderLocale(), {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));

export const formatNumber = (value: number | null | undefined) =>
  new Intl.NumberFormat(getProviderLocale()).format(Number(value ?? 0));

export const formatDate = (value: string | null | undefined) => {
  const parsed = parseDateValue(value);
  if (!parsed) {
    return getNotAvailableLabel();
  }

  return new Intl.DateTimeFormat(getProviderLocale(), {
    dateStyle: "medium",
  }).format(parsed);
};

export const formatDateTime = (value: string | null | undefined) => {
  const parsed = parseDateValue(value);
  if (!parsed) {
    return getNotAvailableLabel();
  }

  return new Intl.DateTimeFormat(getProviderLocale(), {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed);
};
