import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Globe2, Save, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  getProviderErrorMessage,
  providerGet,
  providerPatch,
} from "../api";
import { useProviderSubroute } from "../routing";
import {
  EmptyState,
  PageErrorState,
  PageLoader,
  SectionCard,
  StatusBadge,
  formatNumber,
  translateProviderToken,
} from "../ui";
import type {
  ProviderBillingPlan,
  ProviderMarketplaceModule,
  ProviderMarketplaceOverview,
  ProviderUpdateMarketplaceModuleRequest,
} from "../../../types/provider";

const marketplaceViews = ["modules", "featured"] as const;
const marketplacePlanOptions: ProviderBillingPlan[] = [
  "starter",
  "professional",
  "enterprise",
];

interface ModuleDraft {
  badge: string;
  tagline: string;
  marketing_copy: string;
  accent: string;
  sort_order: string;
  plan_availability: ProviderBillingPlan[];
}

function isProviderBillingPlan(value: string): value is ProviderBillingPlan {
  return marketplacePlanOptions.some((plan) => plan === value);
}

function normalizePlanAvailability(values: string[]): ProviderBillingPlan[] {
  const plans = values.filter(isProviderBillingPlan);
  return plans.length > 0 ? plans : [...marketplacePlanOptions];
}

function createModuleDraft(module: ProviderMarketplaceModule): ModuleDraft {
  return {
    badge: module.badge ?? "",
    tagline: module.tagline ?? "",
    marketing_copy: module.marketing_copy ?? "",
    accent: module.accent ?? "",
    sort_order:
      typeof module.sort_order === "number" ? String(module.sort_order) : "",
    plan_availability: normalizePlanAvailability(module.plan_availability),
  };
}

function nullableText(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function areDraftsEqual(left: ModuleDraft, right: ModuleDraft) {
  return (
    left.badge === right.badge &&
    left.tagline === right.tagline &&
    left.marketing_copy === right.marketing_copy &&
    left.accent === right.accent &&
    left.sort_order === right.sort_order &&
    left.plan_availability.join("|") === right.plan_availability.join("|")
  );
}

function hasValidSortOrder(value: string) {
  if (value.trim().length === 0) {
    return true;
  }

  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0;
}

function buildModuleUpdateRequest(
  draft: ModuleDraft,
): ProviderUpdateMarketplaceModuleRequest {
  const request: ProviderUpdateMarketplaceModuleRequest = {
    badge: nullableText(draft.badge),
    tagline: nullableText(draft.tagline),
    marketing_copy: nullableText(draft.marketing_copy),
    accent: nullableText(draft.accent),
    plan_availability: draft.plan_availability,
  };

  if (draft.sort_order.trim().length > 0) {
    request.sort_order = Number(draft.sort_order);
  }

  return request;
}

export default function ProviderMarketplace() {
  const { t } = useTranslation();
  const activeView = useProviderSubroute(marketplaceViews, "modules");
  const queryClient = useQueryClient();
  const [moduleUpdateError, setModuleUpdateError] = useState<string | null>(null);
  const marketplaceQuery = useQuery({
    queryKey: ["provider", "marketplace"],
    queryFn: () =>
      providerGet<ProviderMarketplaceOverview>("/provider/marketplace/overview"),
    refetchOnMount: "always",
    retry: false,
  });

  const updateModule = useMutation({
    mutationFn: (payload: { key: string; body: ProviderUpdateMarketplaceModuleRequest }) =>
      providerPatch<ProviderMarketplaceModule, ProviderUpdateMarketplaceModuleRequest>(
        `/provider/marketplace/modules/${payload.key}`,
        payload.body,
      ),
    onMutate: () => {
      setModuleUpdateError(null);
    },
    onSuccess: async () => {
      toast.success(t("provider.marketplace.updatedToast"));
      await queryClient.invalidateQueries({ queryKey: ["provider", "marketplace"] });
    },
    onError: (error) => {
      const message = getProviderErrorMessage(
        error,
        t("provider.marketplace.updateError"),
      );
      setModuleUpdateError(message);
      toast.error(message);
    },
  });

  if (marketplaceQuery.isLoading) {
    return <PageLoader />;
  }

  if (
    marketplaceQuery.isError ||
    marketplaceQuery.isRefetchError ||
    !marketplaceQuery.data
  ) {
    return (
      <PageErrorState
        title={t("provider.common.unavailableTitle")}
        description={t("provider.marketplace.loadError")}
        onRetry={() => void marketplaceQuery.refetch()}
      />
    );
  }

  const data = marketplaceQuery.data;
  const pendingModuleKey = updateModule.isPending
    ? updateModule.variables?.key
    : null;

  return (
    <div
      className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5"
      data-provider-view={`marketplace-${activeView}`}
    >
      {moduleUpdateError ? (
        <div
          role="alert"
          className="rounded-[1.5rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 shadow-[0_10px_24px_rgba(225,29,72,0.08)]"
        >
          {moduleUpdateError}
        </div>
      ) : null}

      {activeView === "modules" ? (
        <SectionCard
          title={t("provider.marketplace.titleModules")}
          subtitle={t("provider.marketplace.subtitleModules", {
            count: data.totalSchools,
          })}
        >
          {data.modules.length === 0 ? (
            <EmptyState
              icon={Globe2}
              title={t("provider.marketplace.emptyModulesTitle")}
              description={t("provider.marketplace.emptyModulesDescription")}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {data.modules.map((module) => (
                <ModuleCard
                  key={module.key}
                  module={module}
                  isPending={pendingModuleKey === module.key}
                  onToggleFeatured={() =>
                    updateModule.mutate({
                      key: module.key,
                      body: { featured: !module.featured },
                    })
                  }
                  onSave={(body) =>
                    updateModule.mutate({
                      key: module.key,
                      body,
                    })
                  }
                />
              ))}
            </div>
          )}
        </SectionCard>
      ) : null}

      {activeView === "featured" ? (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[0.9fr,1.1fr]">
          <SectionCard
            title={t("provider.marketplace.titleFeatured")}
            subtitle={t("provider.marketplace.subtitleFeatured")}
          >
            {data.featured.length === 0 ? (
              <EmptyState
                icon={Sparkles}
                title={t("provider.marketplace.emptyFeaturedTitle")}
                description={t("provider.marketplace.emptyFeaturedDescription")}
              />
            ) : (
              <div className="space-y-3">
                {data.featured.map((module) => (
                  <div
                    key={module.key}
                    className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-medium text-[var(--app-text)]">
                          {module.label}
                        </div>
                        <div className="mt-1 text-sm text-[var(--app-text-muted)]">
                          {module.tagline || module.description}
                        </div>
                      </div>
                      <StatusBadge status={`${module.adoption_rate}%`} />
                    </div>
                    {module.badge ? (
                      <div className="mt-3">
                        <StatusBadge status={module.badge} />
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard
            title={t("provider.marketplace.titleCandidates")}
            subtitle={t("provider.marketplace.subtitleCandidates")}
          >
            <div className="space-y-3">
              {data.modules
                .filter((module) => !module.featured)
                .sort((left, right) => right.adoption_rate - left.adoption_rate)
                .slice(0, 6)
                .map((module) => (
                  <div
                    key={module.key}
                    className="rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-medium text-[var(--app-text)]">
                          {module.label}
                        </div>
                        <div className="mt-1 text-sm text-[var(--app-text-muted)]">
                          {module.description}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={pendingModuleKey === module.key}
                        aria-busy={pendingModuleKey === module.key}
                        onClick={() =>
                          updateModule.mutate({
                            key: module.key,
                            body: { featured: true },
                          })
                        }
                        className="rounded-2xl border border-white/10 bg-white/6 px-3 py-2 text-xs text-[var(--app-text)] transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {t("provider.marketplace.feature")}
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </SectionCard>
        </div>
      ) : null}
    </div>
  );
}

function ModuleCard({
  module,
  isPending,
  onToggleFeatured,
  onSave,
}: {
  module: ProviderMarketplaceModule;
  isPending: boolean;
  onToggleFeatured: () => void;
  onSave: (body: ProviderUpdateMarketplaceModuleRequest) => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<ModuleDraft>(() =>
    createModuleDraft(module),
  );

  useEffect(() => {
    setDraft(createModuleDraft(module));
  }, [module]);

  const initialDraft = createModuleDraft(module);
  const isDirty = !areDraftsEqual(draft, initialDraft);
  const sortOrderValid = hasValidSortOrder(draft.sort_order);
  const canSave =
    isDirty &&
    sortOrderValid &&
    draft.plan_availability.length > 0 &&
    !isPending;

  const updateDraft = (patch: Partial<ModuleDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
  };
  const togglePlan = (plan: ProviderBillingPlan) => {
    setDraft((current) => {
      const selected = current.plan_availability.includes(plan);
      return {
        ...current,
        plan_availability: selected
          ? current.plan_availability.filter((item) => item !== plan)
          : [...current.plan_availability, plan],
      };
    });
  };

  return (
    <div className="rounded-[1.75rem] border border-white/6 bg-white/[0.03] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-lg font-semibold text-[var(--app-text)]">
            {module.label}
          </div>
          <div className="mt-1 text-sm text-[var(--app-text-muted)]">
            {module.description}
          </div>
        </div>
        <StatusBadge status={module.category} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <div className="text-[var(--app-text-muted)]">
            {t("provider.marketplace.enabled")}
          </div>
          <div className="mt-1 text-lg font-semibold text-[var(--app-text)]">
            {formatNumber(module.enabled_count)}
          </div>
        </div>
        <div>
          <div className="text-[var(--app-text-muted)]">
            {t("provider.marketplace.adoption")}
          </div>
          <div className="mt-1 text-lg font-semibold text-[var(--app-text)]">
            {formatNumber(module.adoption_rate)}%
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        <label className="space-y-1">
          <span className="text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
            {t("provider.marketplace.badgeLabel")}
          </span>
          <input
            value={draft.badge}
            disabled={isPending}
            maxLength={80}
            onChange={(event) => updateDraft({ badge: event.target.value })}
            placeholder={t("provider.marketplace.badgePlaceholder")}
            className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-60"
          />
        </label>

        <label className="space-y-1">
          <span className="text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
            {t("provider.marketplace.sortOrderLabel")}
          </span>
          <input
            value={draft.sort_order}
            disabled={isPending}
            inputMode="numeric"
            onChange={(event) => updateDraft({ sort_order: event.target.value })}
            placeholder={t("provider.marketplace.sortOrderPlaceholder")}
            className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-60"
          />
          {!sortOrderValid ? (
            <span className="block text-xs text-rose-500">
              {t("provider.marketplace.sortOrderError")}
            </span>
          ) : null}
        </label>
      </div>

      <label className="mt-3 block space-y-1">
        <span className="text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
          {t("provider.marketplace.taglineLabel")}
        </span>
        <input
          value={draft.tagline}
          disabled={isPending}
          maxLength={160}
          onChange={(event) => updateDraft({ tagline: event.target.value })}
          placeholder={t("provider.marketplace.taglinePlaceholder")}
          className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-60"
        />
      </label>

      <label className="mt-3 block space-y-1">
        <span className="text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
          {t("provider.marketplace.marketingCopyLabel")}
        </span>
        <textarea
          value={draft.marketing_copy}
          disabled={isPending}
          maxLength={1000}
          rows={4}
          onChange={(event) =>
            updateDraft({ marketing_copy: event.target.value })
          }
          placeholder={t("provider.marketplace.marketingCopyPlaceholder")}
          className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-60"
        />
      </label>

      <label className="mt-3 block space-y-1">
        <span className="text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
          {t("provider.marketplace.accentLabel")}
        </span>
        <input
          value={draft.accent}
          disabled={isPending}
          maxLength={32}
          onChange={(event) => updateDraft({ accent: event.target.value })}
          placeholder={t("provider.marketplace.accentPlaceholder")}
          className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-60"
        />
      </label>

      <div className="mt-4">
        <div className="text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
          {t("provider.marketplace.planAvailabilityLabel")}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {marketplacePlanOptions.map((plan) => {
            const selected = draft.plan_availability.includes(plan);
            return (
              <button
                key={plan}
                type="button"
                disabled={isPending}
                aria-pressed={selected}
                onClick={() => togglePlan(plan)}
                className={`rounded-2xl border px-3 py-2 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  selected
                    ? "border-[var(--app-primary)] bg-[var(--app-primary)]/15 text-[var(--app-text)]"
                    : "border-white/10 bg-black/10 text-[var(--app-text-muted)] hover:bg-black/20"
                }`}
              >
                {translateProviderToken("plan", plan)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={isPending}
          aria-busy={isPending}
          onClick={onToggleFeatured}
          className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-black/10 px-4 py-2.5 text-sm text-[var(--app-text)] transition hover:bg-black/20 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4" />
          {module.featured
            ? t("provider.marketplace.removeFeatured")
            : t("provider.marketplace.featureModule")}
        </button>
        <button
          type="button"
          disabled={!canSave}
          aria-busy={isPending}
          onClick={() => onSave(buildModuleUpdateRequest(draft))}
          className="inline-flex items-center gap-2 rounded-2xl bg-[var(--app-primary)] px-4 py-2.5 text-sm font-medium text-slate-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {t("provider.marketplace.saveModule")}
        </button>
      </div>
    </div>
  );
}
