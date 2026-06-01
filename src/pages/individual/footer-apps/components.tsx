import {
  Bookmark,
  CheckCircle2,
  Image as ImageIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import type {
  FooterAppMetric,
  FooterAppProviderStatus,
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
}: {
  title: string;
  description: string;
  card: FooterVisualCard | null;
  onToggleSaved?: (card: FooterVisualCard) => void;
}) {
  return (
    <SectionCard>
      <SectionHeader title={title} subtitle={description} />
      {card ? (
        <VisualCard card={card} onToggleSaved={onToggleSaved} featured />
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
}: {
  title: string;
  subtitle: string;
  items: FooterVisualCard[];
  emptyTitle: string;
  emptyDescription: string;
  onToggleSaved?: (card: FooterVisualCard) => void;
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

function VisualCard({
  card,
  featured = false,
  onToggleSaved,
}: {
  card: FooterVisualCard;
  featured?: boolean;
  onToggleSaved?: (card: FooterVisualCard) => void;
}) {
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
                aria-pressed={card.saved}
                className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl border transition ${
                  card.saved
                    ? "border-indigo-200 bg-indigo-50 text-indigo-600"
                    : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700"
                }`}
              >
                <Bookmark className="h-4 w-4" />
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
