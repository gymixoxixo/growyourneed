import type { ElementType, ReactNode } from "react";

export const PROVIDER_THEME_PRESET = {
  primary: "#72d5db",
  primaryGlow: "rgba(114, 213, 219, 0.34)",
  pageBg: "#091117",
  headerBg: "rgba(13, 23, 32, 0.82)",
  sidebarBg: "rgba(10, 18, 26, 0.76)",
  sidebarAccent: "#17212b",
  text: "#f4efe7",
  textMuted: "#9fb0bd",
  border: "rgba(174, 190, 204, 0.18)",
  glassBorder: "rgba(255, 244, 220, 0.08)",
  glassShadow: "0 18px 64px rgba(0, 0, 0, 0.28)",
  subnavBg: "rgba(20, 29, 39, 0.92)",
  subnavText: "#f8f4ec",
  footerBg: "rgba(14, 22, 30, 0.92)",
  footerText: "#d9d2c6",
  accent: "#d6b780",
  chrome: "#111a22",
};

export function PageLoader() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-cyan-200/60 border-t-cyan-400" />
    </div>
  );
}

export function SectionCard({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`glass-panel motion-panel rounded-[2rem] border border-white/6 bg-white/[0.03] p-5 shadow-[0_18px_64px_rgba(0,0,0,0.24)] ${className}`}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold tracking-[0.22em] text-[var(--app-text)] uppercase">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-1 text-sm text-[var(--app-text-muted)]">
              {subtitle}
            </p>
          ) : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

const toneClasses: Record<string, string> = {
  cyan: "from-cyan-500/90 via-sky-400/80 to-cyan-200/70 text-slate-950",
  gold: "from-amber-200 via-yellow-100 to-orange-200 text-slate-950",
  rose: "from-rose-500/90 via-orange-400/80 to-amber-300/70 text-slate-950",
  emerald: "from-emerald-400/90 via-teal-300/80 to-cyan-200/70 text-slate-950",
  violet: "from-indigo-400/90 via-violet-300/80 to-cyan-200/70 text-slate-950",
};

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
      className={`motion-panel relative overflow-hidden rounded-[2rem] border border-white/8 bg-linear-to-br p-5 text-start shadow-[0_20px_60px_rgba(0,0,0,0.22)] ${toneClasses[tone]} ${onClick ? "cursor-pointer hover:-translate-y-0.5" : "cursor-default"}`}
    >
      <div className="absolute inset-y-0 right-0 w-24 bg-white/10 blur-2xl" />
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
        <div className="rounded-2xl bg-slate-950/12 p-3 backdrop-blur-sm">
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
      ? "bg-emerald-500/15 text-emerald-200 ring-emerald-400/20"
      : normalized === "trial" || normalized === "open" || normalized === "generated"
        ? "bg-cyan-500/15 text-cyan-100 ring-cyan-400/20"
        : normalized === "suspended" || normalized === "warning" || normalized === "pending"
          ? "bg-amber-500/15 text-amber-100 ring-amber-300/20"
          : normalized === "cancelled" || normalized === "failed" || normalized === "error" || normalized === "past_due" || normalized === "overdue"
            ? "bg-rose-500/15 text-rose-100 ring-rose-300/20"
            : "bg-slate-500/15 text-slate-100 ring-slate-300/20";

  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-[10px] font-semibold tracking-[0.18em] uppercase ring-1 ${tone} ${className}`}
    >
      {status || "Unknown"}
    </span>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: ElementType;
  title: string;
  description: string;
}) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center rounded-[2rem] border border-dashed border-white/10 bg-black/10 px-6 py-10 text-center">
      <div className="mb-4 rounded-full bg-white/6 p-4">
        <Icon className="h-6 w-6 text-[var(--app-primary)]" />
      </div>
      <h3 className="text-lg font-semibold text-[var(--app-text)]">{title}</h3>
      <p className="mt-2 max-w-md text-sm text-[var(--app-text-muted)]">
        {description}
      </p>
    </div>
  );
}

export const formatCurrency = (value: number | null | undefined, currency = "USD") =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));

export const formatNumber = (value: number | null | undefined) =>
  new Intl.NumberFormat("en-US").format(Number(value ?? 0));

export const formatDate = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleDateString() : "—";

export const formatDateTime = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleString() : "—";
