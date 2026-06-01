import type { ElementType, ReactNode } from "react";
import { join } from "../ui";

export const financePageClass =
  "flex flex-1 min-h-0 flex-col gap-4 overflow-y-auto px-1 py-1 sm:px-2 sm:py-2 md:px-4 lg:gap-5 xl:gap-6";

export const financeInputClass =
  "w-full rounded-2xl border border-slate-200/80 bg-white/95 px-4 py-2.5 text-sm text-slate-900 shadow-[0_10px_25px_rgba(15,23,42,0.05)] outline-none transition placeholder:text-slate-400 focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100";

export const financeTextareaClass = join(
  financeInputClass,
  "min-h-28 resize-y",
);

export const financeButtonPrimaryClass =
  "inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-2.5 text-sm font-black text-white shadow-lg shadow-indigo-500/20 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-indigo-500/25 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0";

export const financeButtonSecondaryClass =
  "inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white/95 px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-[0_8px_20px_rgba(15,23,42,0.04)] transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60";

export const financeButtonDangerClass =
  "inline-flex items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 shadow-sm transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60";

export function FinanceHero({
  eyebrow,
  title,
  description,
  actions,
  aside,
  footer,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
  aside?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden rounded-[28px] border border-slate-200/80 bg-[radial-gradient(circle_at_top_left,_rgba(99,102,241,0.14),_transparent_28%),radial-gradient(circle_at_bottom_right,_rgba(14,165,233,0.14),_transparent_28%),linear-gradient(135deg,_rgba(255,255,255,0.98),_rgba(248,250,252,0.94))] p-5 shadow-[0_20px_60px_rgba(15,23,42,0.07)] sm:p-6">
      <div className="pointer-events-none absolute -left-16 top-4 h-24 w-24 rounded-full bg-indigo-200/40 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-32 w-32 rounded-full bg-sky-200/40 blur-3xl" />
      <div className="relative grid gap-4 lg:grid-cols-[minmax(0,1.45fr),minmax(250px,0.78fr)] lg:items-start">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.24em] text-indigo-500">
            {eyebrow}
          </p>
          <h1 className="mt-2 text-[2.35rem] font-black leading-none tracking-tight text-slate-950 sm:text-[2.8rem]">
            {title}
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
            {description}
          </p>
          {actions ? <div className="mt-4 flex flex-wrap gap-3">{actions}</div> : null}
        </div>
        {aside ? (
          <div className="relative overflow-hidden rounded-[24px] border border-white/70 bg-white/78 p-4 shadow-[0_12px_30px_rgba(15,23,42,0.07)] backdrop-blur">
            {aside}
          </div>
        ) : null}
      </div>
      {footer ? (
        <div className="relative mt-4 border-t border-white/70 pt-4">{footer}</div>
      ) : null}
    </section>
  );
}

export function FinanceInsightCard({
  icon: Icon,
  label,
  title,
  description,
  tone = "indigo",
}: {
  icon: ElementType;
  label: string;
  title: string;
  description: string;
  tone?: "indigo" | "emerald" | "amber" | "rose" | "sky";
}) {
  const toneClass =
    tone === "emerald"
      ? "bg-emerald-50 text-emerald-700"
      : tone === "amber"
        ? "bg-amber-50 text-amber-700"
        : tone === "rose"
          ? "bg-rose-50 text-rose-700"
          : tone === "sky"
            ? "bg-sky-50 text-sky-700"
            : "bg-indigo-50 text-indigo-700";

  return (
    <div>
      <div className="flex items-start gap-3">
        <div className={join("rounded-2xl p-2.5 shadow-sm", toneClass)}>
          <Icon className="h-4.5 w-4.5" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">
            {label}
          </p>
          <p className="mt-1.5 text-lg font-black tracking-tight text-slate-950">
            {title}
          </p>
          <p className="mt-1.5 text-sm leading-6 text-slate-600">
            {description}
          </p>
        </div>
      </div>
    </div>
  );
}

export function FinanceStatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = "indigo",
  className,
}: {
  icon: ElementType;
  label: string;
  value: string | number;
  hint?: string;
  tone?: "indigo" | "emerald" | "amber" | "rose" | "sky";
  className?: string;
}) {
  const toneClass =
    tone === "emerald"
      ? "border-emerald-100 bg-emerald-50/70 text-emerald-700"
      : tone === "amber"
        ? "border-amber-100 bg-amber-50/70 text-amber-700"
        : tone === "rose"
          ? "border-rose-100 bg-rose-50/70 text-rose-700"
          : tone === "sky"
            ? "border-sky-100 bg-sky-50/70 text-sky-700"
            : "border-indigo-100 bg-indigo-50/70 text-indigo-700";

  return (
    <div
      className={join(
        "rounded-[24px] border p-4 shadow-[0_12px_30px_rgba(15,23,42,0.05)]",
        toneClass,
        className,
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-500">
            {label}
          </p>
          <p className="mt-2.5 text-[1.75rem] font-black tracking-tight text-slate-950">
            {value}
          </p>
        </div>
        <div className="rounded-2xl bg-white/80 p-2.5 shadow-sm">
          <Icon className="h-4.5 w-4.5" />
        </div>
      </div>
      {hint ? <p className="mt-2.5 text-sm text-slate-600">{hint}</p> : null}
    </div>
  );
}

export function FinancePanel({
  title,
  description,
  action,
  children,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={join(
        "rounded-[26px] border border-slate-200/80 bg-white/95 p-4 shadow-[0_16px_40px_rgba(15,23,42,0.05)] backdrop-blur sm:p-5",
        className,
      )}
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-black tracking-tight text-slate-950 sm:text-xl">
            {title}
          </h2>
          {description ? (
            <p className="mt-1 text-sm text-slate-500">{description}</p>
          ) : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function FinanceFilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={join(
        "inline-flex items-center rounded-full border px-3 py-1.5 text-[11px] font-black uppercase tracking-[0.16em] transition",
        active
          ? "border-indigo-200 bg-indigo-50 text-indigo-700 shadow-sm"
          : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700",
      )}
    >
      {label}
    </button>
  );
}

export function FinancePagination({
  page,
  totalPages,
  onPrevious,
  onNext,
}: {
  page: number;
  totalPages: number;
  onPrevious: () => void;
  onNext: () => void;
}) {
  if (totalPages <= 1) {
    return null;
  }

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-4">
      <p className="text-sm text-slate-500">
        Page <span className="font-black text-slate-900">{page}</span> of{" "}
        <span className="font-black text-slate-900">{totalPages}</span>
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          className={financeButtonSecondaryClass}
          disabled={page <= 1}
          onClick={onPrevious}
        >
          Previous
        </button>
        <button
          type="button"
          className={financeButtonSecondaryClass}
          disabled={page >= totalPages}
          onClick={onNext}
        >
          Next
        </button>
      </div>
    </div>
  );
}

export function FinanceBadge({
  label,
  tone = "slate",
}: {
  label: string;
  tone?: "slate" | "indigo" | "emerald" | "amber" | "rose";
}) {
  const toneClass =
    tone === "emerald"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : tone === "amber"
        ? "border-amber-200 bg-amber-50 text-amber-700"
        : tone === "rose"
          ? "border-rose-200 bg-rose-50 text-rose-700"
          : tone === "indigo"
            ? "border-indigo-200 bg-indigo-50 text-indigo-700"
            : "border-slate-200 bg-slate-50 text-slate-700";

  return (
    <span
      className={join(
        "inline-flex items-center rounded-full border px-3 py-1 text-xs font-black uppercase tracking-[0.16em]",
        toneClass,
      )}
    >
      {label}
    </span>
  );
}

export function FinanceEmptyState({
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
    <div className="rounded-[24px] border border-dashed border-slate-200 bg-slate-50/80 px-5 py-8 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-white text-slate-500 shadow-sm">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-xl font-black tracking-tight text-slate-950">
        {title}
      </h3>
      <p className="mx-auto mt-2.5 max-w-2xl text-sm leading-6 text-slate-600">
        {description}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function FinanceField({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-black uppercase tracking-[0.18em] text-slate-500">
        {label}
      </span>
      {children}
      {hint ? <span className="mt-2 block text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
}
