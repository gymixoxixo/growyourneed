import { useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { providerGet } from "../api";
import { useProviderSubroute } from "../routing";
import {
  EmptyState,
  MetricCard,
  PageErrorState,
  PageLoader,
  SectionCard,
  StatusBadge,
  formatDate,
  formatNumber,
} from "../ui";
import type {
  ProviderComplianceOverview,
  ProviderComplianceReport,
} from "../../../types/provider";

const complianceViews = ["overview", "reports"] as const;

export default function ProviderCompliance() {
  const { t } = useTranslation();
  const activeView = useProviderSubroute(complianceViews, "overview");
  const complianceQuery = useQuery({
    queryKey: ["provider", "compliance"],
    queryFn: async () => {
      const [overview, reports] = await Promise.all([
        providerGet<ProviderComplianceOverview>("/provider/compliance/overview"),
        providerGet<ProviderComplianceReport[]>("/provider/compliance/reports"),
      ]);
      return { overview, reports };
    },
    refetchOnMount: "always",
    retry: false,
  });

  if (complianceQuery.isLoading) {
    return <PageLoader />;
  }

  if (
    complianceQuery.isError ||
    complianceQuery.isRefetchError ||
    !complianceQuery.data
  ) {
    return (
      <PageErrorState
        title={t("provider.common.unavailableTitle")}
        description={t("provider.compliance.loadError")}
        onRetry={() => void complianceQuery.refetch()}
      />
    );
  }

  const { overview, reports } = complianceQuery.data;

  return (
    <div
      className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5"
      data-provider-view={`compliance-${activeView}`}
    >
      <SectionCard
        title={
          activeView === "overview"
            ? t("provider.compliance.titleOverview")
            : t("provider.compliance.titleReports")
        }
        subtitle={
          activeView === "overview"
            ? t("provider.compliance.subtitleOverview")
            : t("provider.compliance.subtitleReports")
        }
      >
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
          <MetricCard
            label={t("provider.compliance.metricTotalReports")}
            value={formatNumber(overview.summary.total_reports)}
            meta={t("provider.compliance.metricTotalReportsMeta", {
              year: overview.currentYear,
            })}
            icon={ShieldCheck}
            tone="cyan"
          />
          <MetricCard
            label={t("provider.compliance.metricSubmitted")}
            value={formatNumber(overview.summary.submitted_reports)}
            meta={t("provider.compliance.metricSubmittedMeta", {
              count: overview.summary.generated_reports,
            })}
            icon={ShieldCheck}
            tone="emerald"
          />
          <MetricCard
            label={t("provider.compliance.metricPending")}
            value={formatNumber(overview.summary.pending_reports)}
            meta={t("provider.compliance.metricPendingMeta", {
              count: overview.summary.error_reports,
            })}
            icon={ShieldCheck}
            tone="gold"
          />
          <MetricCard
            label={t("provider.compliance.metricMissing")}
            value={formatNumber(overview.missing_reports)}
            meta={t("provider.compliance.metricMissingMeta")}
            icon={ShieldCheck}
            tone="rose"
          />
        </div>
      </SectionCard>

      {activeView === "overview" ? (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[0.95fr,1.2fr]">
          <SectionCard
            title={t("provider.compliance.coverageTitle")}
            subtitle={t("provider.compliance.coverageSubtitle")}
          >
            <div className="space-y-3">
              {overview.reportTypeBreakdown.map((item) => (
                <div
                  key={item.report_type}
                  className="rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-sm font-medium text-[var(--app-text)]">
                      {item.report_type.replace(/_/g, " ")}
                    </div>
                    <StatusBadge
                      status={t("provider.compliance.submittedBadge", {
                        count: item.submitted,
                      })}
                    />
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-3 text-xs text-[var(--app-text-muted)]">
                    <div>
                      {t("provider.compliance.generatedCount", {
                        count: item.generated,
                      })}
                    </div>
                    <div>
                      {t("provider.compliance.pendingCount", {
                        count: item.pending,
                      })}
                    </div>
                    <div>
                      {t("provider.compliance.errorsCount", {
                        count: item.errors,
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            title={t("provider.compliance.activityTitle")}
            subtitle={t("provider.compliance.activitySubtitle")}
          >
            <div className="space-y-3">
              {overview.recentActivity.map((report) => (
                <ReportCard key={report.id} report={report} />
              ))}
            </div>
          </SectionCard>
        </div>
      ) : null}

      {activeView === "reports" ? (
        <SectionCard
          title={t("provider.compliance.registerTitle")}
          subtitle={t("provider.compliance.registerSubtitle")}
        >
          {reports.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title={t("provider.compliance.emptyReportsTitle")}
              description={t("provider.compliance.emptyReportsDescription")}
            />
          ) : (
            <div className="space-y-3">
              {reports.map((report) => (
                <ReportCard key={report.id} report={report} />
              ))}
            </div>
          )}
        </SectionCard>
      ) : null}
    </div>
  );
}

function ReportCard({
  report,
}: {
  report: ProviderComplianceReport;
}) {
  const { t } = useTranslation();

  return (
    <div className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-medium text-[var(--app-text)]">
            {report.school_name || t("provider.compliance.schoolFallback")}
          </div>
          <div className="mt-1 text-sm text-[var(--app-text-muted)]">
            {report.report_type.replace(/_/g, " ")} / {report.report_year}
          </div>
        </div>
        <StatusBadge status={report.status} />
      </div>
      <div className="mt-3 text-xs text-[var(--app-text-muted)]">
        {report.submitted_at
          ? t("provider.compliance.submittedAt", {
              date: formatDate(report.submitted_at),
            })
          : t("provider.compliance.generatedAt", {
              date: formatDate(report.generated_at),
            })}
      </div>
    </div>
  );
}
