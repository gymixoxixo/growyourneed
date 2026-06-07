import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import type {
  FooterAppMetric,
  FooterAppProviderStatus,
  FooterSavedItem,
  FooterStatusRow,
  FooterVisualCard,
} from "../../../types/footer-apps";
import {
  EmptyState,
  MetricCard,
  SectionCard,
  SectionHeader,
  StatusPill,
} from "../ui";

const toneMap: Record<FooterAppMetric["tone"], "indigo" | "emerald" | "amber" | "rose" | "sky" | "slate"> =
  {
    indigo: "indigo",
    emerald: "emerald",
    amber: "amber",
    rose: "rose",
    sky: "sky",
    violet: "indigo",
    slate: "slate",
  };

export interface FooterAppSavedActionState {
  pendingCardId: string | null;
  disabled: boolean;
}

export function FooterAppQueryState({
  isLoading,
  isError,
  onRetry,
  title,
  description,
}: {
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  title: string;
  description: string;
}) {
  if (isLoading) {
    return (
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
        <SectionCard>
          <div className="flex min-h-80 flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
            <p className="text-sm font-bold text-slate-600">
              Loading footer app...
            </p>
          </div>
        </SectionCard>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
        <SectionCard>
          <div className="flex min-h-80 flex-col items-center justify-center gap-4 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight text-slate-900">
                {title}
              </h2>
              <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">
                {description}
              </p>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </button>
          </div>
        </SectionCard>
      </div>
    );
  }

  return null;
}

export function FooterAppActionError({
  error,
  onRetry,
  onDismiss,
}: {
  error: Error | null;
  onRetry: () => void;
  onDismiss: () => void;
}) {
  if (!error) {
    return null;
  }

  const message =
    error.message.trim().length > 0
      ? error.message
      : "The saved item could not be updated.";

  return (
    <SectionCard className="border-rose-200 bg-rose-50/80">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-rose-500 shadow-sm">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-black tracking-tight text-slate-900">
              Saved item update failed
            </h2>
            <p className="mt-1 text-sm text-slate-600">{message}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 rounded-2xl border border-rose-200 bg-white px-3 py-2 text-sm font-bold text-rose-700 shadow-sm transition hover:border-rose-300 hover:bg-rose-50"
          >
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex items-center rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
          >
            Dismiss
          </button>
        </div>
      </div>
    </SectionCard>
  );
}

export function FooterAppMetrics({
  metrics,
}: {
  metrics: FooterAppMetric[];
}) {
  if (metrics.length === 0) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {metrics.map((metric) => (
        <MetricCard
          key={metric.label}
          icon={CheckCircle2}
          label={metric.label}
          value={metric.value}
          hint={metric.detail}
          tone={toneMap[metric.tone]}
        />
      ))}
    </div>
  );
}

export function FooterAppProviderBanner({
  providerStatus,
  action,
}: {
  providerStatus: FooterAppProviderStatus | null;
  action?: ReactNode;
}) {
  if (!providerStatus) {
    return null;
  }

  const tone =
    providerStatus.state === "ready" ? "emerald" : "amber";

  return (
    <SectionCard
      className={
        providerStatus.state === "ready"
          ? "border-emerald-200 bg-emerald-50/70"
          : "border-amber-200 bg-amber-50/70"
      }
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">
            Provider status
          </p>
          <h2 className="mt-1 text-lg font-black tracking-tight text-slate-900">
            {providerStatus.state === "ready"
              ? "Provider connected"
              : "Provider unavailable"}
          </h2>
          <p className="mt-2 text-sm text-slate-600">{providerStatus.message}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <StatusPill label={providerStatus.provider} tone={tone} />
          {action}
        </div>
      </div>
    </SectionCard>
  );
}

export function FooterAppFeaturedCard({
  title,
  description,
  card,
  onToggleSaved,
  savedActionState,
}: {
  title: string;
  description: string;
  card: FooterVisualCard | null;
  onToggleSaved?: (card: FooterVisualCard) => void;
  savedActionState?: FooterAppSavedActionState;
}) {
  return (
    <SectionCard>
      <SectionHeader title={title} subtitle={description} />
      {card ? (
        <VisualCard
          card={card}
          onToggleSaved={onToggleSaved}
          savedActionState={savedActionState}
          featured
        />
      ) : (
        <EmptyState
          title="No featured item yet"
          description="Connect a provider or save content to make this area active."
        />
      )}
    </SectionCard>
  );
}

export function FooterAppVisualSection({
  title,
  subtitle,
  items,
  emptyTitle,
  emptyDescription,
  onToggleSaved,
  savedActionState,
}: {
  title: string;
  subtitle: string;
  items: FooterVisualCard[];
  emptyTitle: string;
  emptyDescription: string;
  onToggleSaved?: (card: FooterVisualCard) => void;
  savedActionState?: FooterAppSavedActionState;
}) {
  return (
    <SectionCard>
      <SectionHeader title={title} subtitle={subtitle} />
      {items.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <VisualCard
              key={item.id}
              card={item}
              onToggleSaved={onToggleSaved}
              savedActionState={savedActionState}
            />
          ))}
        </div>
      ) : (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      )}
    </SectionCard>
  );
}

export function FooterAppStatusSection({
  title,
  subtitle,
  items,
  emptyTitle,
  emptyDescription,
}: {
  title: string;
  subtitle: string;
  items: FooterStatusRow[];
  emptyTitle: string;
  emptyDescription: string;
}) {
  return (
    <SectionCard>
      <SectionHeader title={title} subtitle={subtitle} />
      {items.length > 0 ? (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4"
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill
                      label={item.status}
                      tone={
                        item.status.toLowerCase().includes("paid") ||
                        item.status.toLowerCase().includes("current")
                          ? "emerald"
                          : item.status.toLowerCase().includes("cancel") ||
                              item.status.toLowerCase().includes("failed")
                            ? "rose"
                            : item.status.toLowerCase().includes("draft") ||
                                item.status.toLowerCase().includes("pending")
                              ? "amber"
                              : "indigo"
                      }
                    />
                    {item.subtitle ? (
                      <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                        {item.subtitle}
                      </span>
                    ) : null}
                  </div>
                  <h3 className="mt-3 text-base font-black tracking-tight text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600">{item.detail}</p>
                </div>
                <div className="text-right">
                  {item.amount_label ? (
                    <p className="text-sm font-black text-slate-900">
                      {item.amount_label}
                    </p>
                  ) : null}
                  {item.timestamp ? (
                    <p className="mt-1 text-xs text-slate-400">{item.timestamp}</p>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      )}
    </SectionCard>
  );
}

export function FooterAppSavedItemsSection({
  title,
  subtitle,
  items,
  emptyTitle,
  emptyDescription,
  toCard,
  onToggleSaved,
  savedActionState,
  selectedItemId,
  layout = "grid",
}: {
  title: string;
  subtitle: string;
  items: FooterSavedItem[];
  emptyTitle: string;
  emptyDescription: string;
  toCard: (item: FooterSavedItem) => FooterVisualCard;
  onToggleSaved: (card: FooterVisualCard) => void;
  savedActionState: FooterAppSavedActionState;
  selectedItemId?: string | null;
  layout?: "grid" | "stack";
}) {
  const hasSelectedItem =
    selectedItemId !== null &&
    selectedItemId !== undefined &&
    items.some((item) => item.id === selectedItemId);

  return (
    <SectionCard>
      <SectionHeader title={title} subtitle={subtitle} />
      {selectedItemId && !hasSelectedItem ? (
        <div className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="font-semibold">
            The selected saved item is no longer available in this app.
          </p>
        </div>
      ) : null}
      {items.length > 0 ? (
        <div
          className={
            layout === "stack"
              ? "space-y-3"
              : "grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          }
        >
          {items.map((item) => {
            const card = toCard(item);
            const isPending = savedActionState.pendingCardId === card.id;
            const isSelected = selectedItemId === item.id;

            return (
              <FooterAppSavedItemButton
                key={item.id}
                item={item}
                card={card}
                disabled={savedActionState.disabled}
                isPending={isPending}
                isSelected={isSelected}
                onToggleSaved={onToggleSaved}
              />
            );
          })}
        </div>
      ) : (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      )}
    </SectionCard>
  );
}

function FooterAppSavedItemButton({
  item,
  card,
  disabled,
  isPending,
  isSelected,
  onToggleSaved,
}: {
  item: FooterSavedItem;
  card: FooterVisualCard;
  disabled: boolean;
  isPending: boolean;
  isSelected: boolean;
  onToggleSaved: (card: FooterVisualCard) => void;
}) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isSelected) {
      return;
    }

    buttonRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
    buttonRef.current?.focus({ preventScroll: true });
  }, [isSelected]);

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={() => onToggleSaved(card)}
      disabled={disabled}
      aria-busy={isPending}
      aria-current={isSelected ? "true" : undefined}
      aria-label={
        isSelected
          ? `Selected from search. Remove ${item.title} from saved items`
          : `Remove ${item.title} from saved items`
      }
      className={`w-full rounded-2xl border p-4 text-left transition ${
        isSelected
          ? "border-indigo-300 bg-indigo-50/80 shadow-sm ring-2 ring-indigo-200"
          : "border-slate-100 bg-slate-50/80"
      } ${
        disabled
          ? "cursor-not-allowed opacity-70"
          : "hover:border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-200"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-black tracking-tight text-slate-900">
              {item.title}
            </p>
            {isSelected ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-white px-2 py-1 text-[11px] font-black uppercase tracking-[0.14em] text-indigo-600">
                <Bookmark className="h-3 w-3" />
                Selected from search
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
            {item.tab_id}
          </p>
        </div>
        {isPending ? (
          <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-indigo-500" />
        ) : null}
      </div>
      {item.subtitle ? (
        <p className="mt-2 text-sm text-slate-600">{item.subtitle}</p>
      ) : null}
    </button>
  );
}

function VisualCard({
  card,
  featured = false,
  onToggleSaved,
  savedActionState,
}: {
  card: FooterVisualCard;
  featured?: boolean;
  onToggleSaved?: (card: FooterVisualCard) => void;
  savedActionState?: FooterAppSavedActionState;
}) {
  const isSavedActionPending = savedActionState?.pendingCardId === card.id;
  const isSavedActionDisabled = savedActionState?.disabled ?? false;

  return (
    <div
      className={`rounded-2xl border border-slate-100 bg-white shadow-sm ${
        featured ? "overflow-hidden" : "p-4"
      }`}
    >
      <div className={featured ? "grid grid-cols-1 lg:grid-cols-[220px,1fr]" : ""}>
        <div
          className={`flex items-center justify-center ${
            featured ? "min-h-56 bg-slate-100" : "mb-4 h-36 rounded-2xl bg-slate-100"
          }`}
        >
          {card.image_url ? (
            <img
              src={card.image_url}
              alt={card.title}
              className={`h-full w-full object-cover ${
                featured ? "" : "rounded-2xl"
              }`}
            />
          ) : (
            <ImageIcon className="h-10 w-10 text-slate-300" />
          )}
        </div>

        <div className={featured ? "p-5" : ""}>
          <div className="flex items-start justify-between gap-3">
            <div>
              {card.badge ? (
                <StatusPill label={card.badge} tone="indigo" />
              ) : null}
              <h3 className="mt-3 text-lg font-black tracking-tight text-slate-900">
                {card.title}
              </h3>
              {card.subtitle ? (
                <p className="mt-1 text-sm font-medium text-slate-500">
                  {card.subtitle}
                </p>
              ) : null}
            </div>
            {onToggleSaved ? (
              <button
                type="button"
                onClick={() => onToggleSaved(card)}
                disabled={isSavedActionDisabled}
                aria-busy={isSavedActionPending}
                aria-label={
                  card.saved
                    ? `Remove ${card.title} from saved items`
                    : `Save ${card.title}`
                }
                aria-pressed={card.saved}
                className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl border transition ${
                  isSavedActionDisabled
                    ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400"
                    : card.saved
                    ? "border-indigo-200 bg-indigo-50 text-indigo-600"
                    : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700"
                }`}
              >
                {isSavedActionPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Bookmark className="h-4 w-4" />
                )}
              </button>
            ) : null}
          </div>
          {card.description ? (
            <p className="mt-3 text-sm leading-6 text-slate-600">
              {card.description}
            </p>
          ) : null}
          {(card.meta_primary || card.meta_secondary) ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {card.meta_primary ? (
                <StatusPill label={card.meta_primary} tone="emerald" />
              ) : null}
              {card.meta_secondary ? (
                <StatusPill label={card.meta_secondary} tone="slate" />
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
