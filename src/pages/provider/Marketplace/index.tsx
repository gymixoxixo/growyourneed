import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Globe2, Sparkles } from "lucide-react";
import { useState } from "react";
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
} from "../ui";
import type {
  ProviderMarketplaceModule,
  ProviderMarketplaceOverview,
  ProviderUpdateMarketplaceModuleRequest,
} from "../../../types/provider";

const marketplaceViews = ["modules", "featured"] as const;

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
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {data.modules.map((module) => (
                <ModuleCard
                  key={module.key}
                  module={module}
                  onToggleFeatured={() =>
                    updateModule.mutate({
                      key: module.key,
                      body: { featured: !module.featured },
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
                        onClick={() =>
                          updateModule.mutate({
                            key: module.key,
                            body: { featured: true },
                          })
                        }
                        className="rounded-2xl border border-white/10 bg-white/6 px-3 py-2 text-xs text-[var(--app-text)] transition hover:bg-white/10"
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
  onToggleFeatured,
}: {
  module: ProviderMarketplaceModule;
  onToggleFeatured: () => void;
}) {
  const { t } = useTranslation();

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
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {module.plan_availability.map((plan) => (
          <StatusBadge key={plan} status={plan} />
        ))}
      </div>
      <button
        type="button"
        onClick={onToggleFeatured}
        className="mt-4 inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-black/10 px-4 py-2.5 text-sm text-[var(--app-text)] transition hover:bg-black/20"
      >
        <Sparkles className="h-4 w-4" />
        {module.featured
          ? t("provider.marketplace.removeFeatured")
          : t("provider.marketplace.featureModule")}
      </button>
    </div>
  );
}
