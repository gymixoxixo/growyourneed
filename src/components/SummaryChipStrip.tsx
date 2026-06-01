import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

const joinClasses = (...values: Array<string | false | null | undefined>) =>
  values.filter(Boolean).join(" ");

export interface SummaryChipItem {
  key: string;
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  meta?: ReactNode;
  onClick?: () => void;
  minWidthClassName?: string;
  surfaceClassName?: string;
  iconContainerClassName?: string;
  iconClassName?: string;
  valueClassName?: string;
  labelClassName?: string;
  metaClassName?: string;
}

export function SummaryChipStrip({
  items,
  leading,
  className,
  leadingClassName,
  chipsClassName,
}: {
  items: SummaryChipItem[];
  leading?: ReactNode;
  className?: string;
  leadingClassName?: string;
  chipsClassName?: string;
}) {
  return (
    <div
      className={joinClasses(
        "flex shrink-0 flex-col gap-2",
        leading ? "lg:flex-row lg:items-center lg:justify-between" : null,
        className,
      )}
    >
      {leading ? (
        <div
          className={joinClasses(
            "flex flex-wrap items-center gap-2",
            leadingClassName,
          )}
        >
          {leading}
        </div>
      ) : null}

      <div
        className={joinClasses(
          "flex flex-wrap items-center gap-2.5",
          leading ? "lg:justify-end" : null,
          chipsClassName,
        )}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const content = (
            <>
              <div
                className={joinClasses(
                  "flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-slate-100 via-white to-slate-100 shadow-sm ring-1 ring-white/80",
                  item.iconContainerClassName,
                )}
              >
                <Icon
                  className={joinClasses(
                    "h-4 w-4 text-slate-700",
                    item.iconClassName,
                  )}
                />
              </div>
              <div className="min-w-0">
                <p
                  className={joinClasses(
                    "truncate text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400",
                    item.labelClassName,
                  )}
                >
                  {item.label}
                </p>
                <p
                  className={joinClasses(
                    "text-base font-bold leading-tight text-slate-950",
                    item.valueClassName,
                  )}
                >
                  {item.value}
                </p>
                {item.meta ? (
                  <p
                    className={joinClasses(
                      "truncate text-[11px] text-slate-500",
                      item.metaClassName,
                    )}
                  >
                    {item.meta}
                  </p>
                ) : null}
              </div>
            </>
          );

          const sharedClassName = joinClasses(
            "flex items-center gap-2.5 rounded-[22px] border border-slate-200/80 bg-linear-to-br from-white via-slate-50/80 to-white px-3.5 py-2.5 shadow-[0_10px_30px_-24px_rgba(15,23,42,0.9)] ring-1 ring-white/70 backdrop-blur-xl",
            "transition-all",
            item.minWidthClassName ?? "min-w-[128px]",
            item.surfaceClassName,
          );

          if (item.onClick) {
            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                className={joinClasses(
                  sharedClassName,
                  "text-start hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_16px_34px_-22px_rgba(79,70,229,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40",
                )}
              >
                {content}
              </button>
            );
          }

          return (
            <div key={item.key} className={sharedClassName}>
              {content}
            </div>
          );
        })}
      </div>
    </div>
  );
}
