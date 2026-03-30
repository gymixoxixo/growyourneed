import { ArrowUpRight, CreditCard } from "lucide-react";

export function CheckoutCTA({
  title,
  description,
  actionLabel,
  onAction,
  disabled,
  secondaryLabel,
  onSecondaryAction,
  secondaryDisabled,
}: {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
  disabled?: boolean;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
  secondaryDisabled?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-5">
      <div className="flex items-start gap-3">
        <div className="rounded-2xl bg-indigo-100 p-3 text-indigo-600">
          <CreditCard className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h3 className="text-base font-black tracking-tight text-slate-900">
            {title}
          </h3>
          <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-3">
        <button
          type="button"
          onClick={onAction}
          disabled={disabled}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
        >
          <ArrowUpRight className="h-4 w-4" />
          {actionLabel}
        </button>
        {secondaryLabel && onSecondaryAction ? (
          <button
            type="button"
            onClick={onSecondaryAction}
            disabled={secondaryDisabled}
            className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            {secondaryLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
