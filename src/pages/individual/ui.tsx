import type { ElementType, ReactNode } from "react";

const toneClasses: Record<string, string> = {
  indigo: "from-indigo-50 to-white border-indigo-100 text-indigo-700",
  emerald: "from-emerald-50 to-white border-emerald-100 text-emerald-700",
  amber: "from-amber-50 to-white border-amber-100 text-amber-700",
  rose: "from-rose-50 to-white border-rose-100 text-rose-700",
  sky: "from-sky-50 to-white border-sky-100 text-sky-700",
  slate: "from-slate-50 to-white border-slate-200 text-slate-700",
};

export const join = (...parts: Array<string | undefined | false>) =>
  parts.filter(Boolean).join(" ");

export function SectionCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={join(
        "rounded-2xl border border-gray-100 bg-white p-5 shadow-sm",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h2 className="text-xl font-black tracking-tight text-slate-900">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export function MetricCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = "indigo",
}: {
  icon: ElementType;
  label: string;
  value: string | number;
  hint?: string;
  tone?: keyof typeof toneClasses;
}) {
  return (
    <div
      className={join(
        "rounded-2xl border bg-gradient-to-br p-4 shadow-sm",
        toneClasses[tone],
      )}
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
          {label}
        </span>
        <div className="rounded-xl bg-white/80 p-2 shadow-sm">
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="text-2xl font-black tracking-tight text-slate-900">
        {value}
      </div>
      {hint ? <p className="mt-2 text-sm text-slate-500">{hint}</p> : null}
    </div>
  );
}

export function StatusPill({
  label,
  tone = "slate",
}: {
  label: string;
  tone?: keyof typeof toneClasses;
}) {
  return (
    <span
      className={join(
        "inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-[0.18em]",
        tone === "slate"
          ? "border-slate-200 bg-slate-50 text-slate-600"
          : tone === "emerald"
            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
            : tone === "amber"
              ? "border-amber-200 bg-amber-50 text-amber-700"
              : tone === "rose"
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-indigo-200 bg-indigo-50 text-indigo-700",
      )}
    >
      {label}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 px-6 py-10 text-center">
      <h3 className="text-lg font-bold text-slate-800">{title}</h3>
      <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">
        {description}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export const formatDate = (value?: string | null) => {
  if (!value) return "-";
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

export const formatDateTime = (value?: string | null) => {
  if (!value) return "-";
  return new Date(value).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

export const formatRelativeTime = (value?: string | null) => {
  if (!value) return "just now";

  const diffMs = Date.now() - new Date(value).getTime();
  const diffMinutes = Math.floor(diffMs / 60_000);

  if (diffMinutes < 1) return "just now";
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;

  return formatDate(value);
};

export const formatCurrency = (
  amount?: number | null,
  currency = "USD",
  options?: Intl.NumberFormatOptions,
) => {
  if (amount == null) return "-";
  return amount.toLocaleString(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
    ...options,
  });
};

export const formatCents = (
  amount?: number | null,
  currency = "USD",
  options?: Intl.NumberFormatOptions,
) => {
  if (amount == null) return "-";
  return formatCurrency(amount / 100, currency, options);
};
