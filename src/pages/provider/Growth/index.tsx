import { useQuery } from "@tanstack/react-query";
import { Globe2, Sparkles, TrendingUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { providerGet } from "../api";
import { useProviderSubroute } from "../routing";
import {
  MetricCard,
  PageErrorState,
  PageLoader,
  SectionCard,
  formatDate,
  formatNumber,
  translateProviderToken,
} from "../ui";
import type { ProviderGrowthOverview } from "../../../types/provider";

const growthViews = ["funnel", "sources", "trend"] as const;

export default function ProviderGrowth() {
  const { t } = useTranslation();
  const activeView = useProviderSubroute(growthViews, "funnel");
  const growthQuery = useQuery({
    queryKey: ["provider", "growth"],
    queryFn: () => providerGet<ProviderGrowthOverview>("/provider/growth/overview"),
    refetchOnMount: "always",
    retry: false,
  });

  if (growthQuery.isLoading) {
    return <PageLoader />;
  }

  if (growthQuery.isError || growthQuery.isRefetchError || !growthQuery.data) {
    return (
      <PageErrorState
        title={t("provider.common.unavailableTitle")}
        description={t("provider.growth.loadError")}
        onRetry={() => void growthQuery.refetch()}
      />
    );
  }

  const data = growthQuery.data;

  return (
    <div
      className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5"
      data-provider-view={`growth-${activeView}`}
    >
      <SectionCard
        title={
          activeView === "funnel"
            ? t("provider.growth.titleFunnel")
            : activeView === "sources"
              ? t("provider.growth.titleSources")
              : t("provider.growth.titleTrend")
        }
        subtitle={
          activeView === "funnel"
            ? t("provider.growth.subtitleFunnel")
            : activeView === "sources"
              ? t("provider.growth.subtitleSources")
              : t("provider.growth.subtitleTrend")
        }
      >
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
          <MetricCard
            label={t("provider.growth.metricInquiries")}
            value={formatNumber(data.funnel.inquiries)}
            meta={t("provider.growth.metricInquiriesMeta", {
              count: data.funnel.applications,
            })}
            icon={TrendingUp}
            tone="cyan"
          />
          <MetricCard
            label={t("provider.growth.metricAccepted")}
            value={formatNumber(data.funnel.acceptedApplications)}
            meta={t("provider.growth.metricAcceptedMeta", {
              count: data.funnel.activeEnrollments,
            })}
            icon={Sparkles}
            tone="emerald"
          />
          <MetricCard
            label={t("provider.growth.metricSchoolsCreated")}
            value={formatNumber(data.funnel.schoolsCreated)}
            meta={t("provider.growth.metricSchoolsCreatedMeta")}
            icon={Globe2}
            tone="gold"
          />
          <MetricCard
            label={t("provider.growth.metricIndividuals")}
            value={formatNumber(data.funnel.individualRegistrations)}
            meta={t("provider.growth.metricIndividualsMeta")}
            icon={Sparkles}
            tone="violet"
          />
        </div>
      </SectionCard>

      {activeView === "funnel" ? (
        <SectionCard
          title={t("provider.growth.funnelTrendTitle")}
          subtitle={t("provider.growth.funnelTrendSubtitle")}
        >
          <div className="space-y-3">
            {data.trends.map((point) => (
              <div
                key={point.month}
                className="rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="text-sm font-medium text-[var(--app-text)]">
                    {point.month}
                  </div>
                  <div className="text-xs text-[var(--app-text-muted)]">
                    {formatNumber(point.inquiries)} - {formatNumber(point.applications)} -{" "}
                    {formatNumber(point.enrollments)}
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-5 gap-2 text-center text-[11px] text-[var(--app-text-muted)]">
                  <GrowthValue
                    label={t("provider.growth.metricInquiries")}
                    value={point.inquiries}
                  />
                  <GrowthValue
                    label={t("provider.growth.appsShort")}
                    value={point.applications}
                  />
                  <GrowthValue
                    label={t("provider.growth.enrollShort")}
                    value={point.enrollments}
                  />
                  <GrowthValue
                    label={t("provider.growth.schoolsShort")}
                    value={point.schools}
                  />
                  <GrowthValue
                    label={t("provider.growth.individualsShort")}
                    value={point.individuals}
                  />
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      ) : null}

      {activeView === "sources" ? (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[0.9fr,1.1fr]">
          <SectionCard
            title={t("provider.growth.sourceMixTitle")}
            subtitle={t("provider.growth.sourceMixSubtitle")}
          >
            <div className="space-y-3">
              {data.sourceMix.map((source) => (
                <div
                  key={source.source}
                  className="flex items-center justify-between rounded-[1.5rem] border border-white/6 bg-black/10 px-4 py-3"
                >
                  <span className="text-sm capitalize text-[var(--app-text)]">
                    {translateProviderToken("source", source.source)}
                  </span>
                  <span className="text-sm text-[var(--app-text-muted)]">
                    {formatNumber(source.count)}
                  </span>
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            title={t("provider.growth.recentPipelineTitle")}
            subtitle={t("provider.growth.recentPipelineSubtitle")}
          >
            <div className="space-y-3">
              {data.recentPipeline.map((item) => (
                <div
                  key={`${item.type}-${item.id}`}
                  className="rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-[var(--app-text)]">
                        {item.label}
                      </div>
                      <div className="mt-1 text-xs text-[var(--app-text-muted)]">
                        {translateProviderToken("audience", item.type)} /{" "}
                        {translateProviderToken("plan", item.plan)}
                      </div>
                    </div>
                    <div className="text-xs text-[var(--app-text-muted)]">
                      {formatDate(item.created_at)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      ) : null}

      {activeView === "trend" ? (
        <SectionCard
          title={t("provider.growth.monthlyRegisterTitle")}
          subtitle={t("provider.growth.monthlyRegisterSubtitle")}
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="text-[11px] tracking-[0.2em] text-[var(--app-text-muted)] uppercase">
                <tr>
                  <th className="pb-3">{t("provider.growth.month")}</th>
                  <th className="pb-3">{t("provider.growth.metricInquiries")}</th>
                  <th className="pb-3">{t("provider.growth.applications")}</th>
                  <th className="pb-3">{t("provider.growth.enrollments")}</th>
                  <th className="pb-3">{t("provider.growth.schools")}</th>
                  <th className="pb-3">{t("provider.growth.individuals")}</th>
                </tr>
              </thead>
              <tbody>
                {data.trends.map((point) => (
                  <tr key={point.month} className="border-t border-white/6">
                    <td className="py-3 text-[var(--app-text)]">{point.month}</td>
                    <td className="py-3 text-[var(--app-text-muted)]">
                      {formatNumber(point.inquiries)}
                    </td>
                    <td className="py-3 text-[var(--app-text-muted)]">
                      {formatNumber(point.applications)}
                    </td>
                    <td className="py-3 text-[var(--app-text-muted)]">
                      {formatNumber(point.enrollments)}
                    </td>
                    <td className="py-3 text-[var(--app-text-muted)]">
                      {formatNumber(point.schools)}
                    </td>
                    <td className="py-3 text-[var(--app-text-muted)]">
                      {formatNumber(point.individuals)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      ) : null}
    </div>
  );
}

function GrowthValue({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="font-medium text-[var(--app-text)]">{formatNumber(value)}</div>
      <div>{label}</div>
    </div>
  );
}
