import { CheckCircle2 } from "lucide-react";
import type { ReactNode } from "react";

export interface TimelineItem {
  id: string;
  title: string;
  description?: string | null;
  meta?: ReactNode;
  badge?: ReactNode;
}

export function Timeline({
  items,
  emptyState,
}: {
  items: TimelineItem[];
  emptyState?: ReactNode;
}) {
  if (items.length === 0) {
    return <>{emptyState ?? null}</>;
  }

  return (
    <div className="space-y-4">
      {items.map((item, index) => (
        <div key={item.id} className="flex gap-4">
          <div className="flex flex-col items-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            {index < items.length - 1 ? (
              <div className="mt-2 h-full w-px bg-slate-200" />
            ) : null}
          </div>
          <div className="min-w-0 flex-1 rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-black tracking-tight text-slate-900">
                    {item.title}
                  </p>
                  {item.badge}
                </div>
                {item.description ? (
                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    {item.description}
                  </p>
                ) : null}
              </div>
              {item.meta ? (
                <div className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                  {item.meta}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
