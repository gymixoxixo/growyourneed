import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Filter, RotateCcw, ShieldCheck } from "lucide-react";
import { useState } from "react";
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
  translateProviderToken,
} from "../ui";
import type {
  ProviderComplianceOverview,
  ProviderComplianceReport,
} from "../../../types/provider";

const complianceViews = ["overview", "reports"] as const;
const complianceReportStatuses = [
  "pending",
  "generated",
  "submitted",
  "error",
] as const;

interface ComplianceReportFilters {
  report_type: string;
  status: string;
  year: string;
}

const initialComplianceReportFilters: ComplianceReportFilters = {
  report_type: "",
  status: "",
  year: "",
};

function toQueryValue(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function hasActiveComplianceFilters(filters: ComplianceReportFilters): boolean {
  return (
    filters.report_type.trim().length > 0 ||
    filters.status.trim().length > 0 ||
    filters.year.trim().length > 0
  );
}

export default function ProviderCompliance() {
  const { t } = useTranslation();
  const activeView = useProviderSubroute(complianceViews, "overview");
  const [filters, setFilters] = useState<ComplianceReportFilters>(
    initialComplianceReportFilters,
  );
  const overviewQuery = useQuery({
    queryKey: ["provider", "compliance", "overview"],
    queryFn: () =>
      providerGet<ProviderComplianceOverview>("/provider/compliance/overview"),
    refetchOnMount: "always",
    retry: false,
  });
  const reportsQuery = useQuery({
    queryKey: [
      "provider",
      "compliance",
      "reports",
      filters.report_type,
      filters.status,
      filters.year,
    ],
    queryFn: () =>
      providerGet<ProviderComplianceReport[]>("/provider/compliance/reports", {
        report_type: toQueryValue(filters.report_type),
        status: toQueryValue(filters.status),
        year: toQueryValue(filters.year),
      }),
    refetchOnMount: "always",
    retry: false,
  });

  if (overviewQuery.isLoading || reportsQuery.isLoading) {
    return <PageLoader />;
  }

  if (
    overviewQuery.isError ||
    overviewQuery.isRefetchError ||
    reportsQuery.isError ||
    reportsQuery.isRefetchError ||
    !overviewQuery.data ||
    !reportsQuery.data
  ) {
    return (
      <PageErrorState
        title={t("provider.common.unavailableTitle")}
        description={t("provider.compliance.loadError")}
        onRetry={() => {
          void overviewQuery.refetch();
          void reportsQuery.refetch();
        }}
      />
    );
  }

  const overview = overviewQuery.data;
  const reports = reportsQuery.data;
  const activeFilters = hasActiveComplianceFilters(filters);
  const reportTypeOptions = overview.reportTypes.map((reportType) => ({
    value: reportType,
    label: translateProviderToken("complianceReport", reportType),
  }));
  const yearOptions = overview.reportYears.map((year) => ({
    value: year,
    label: year,
  }));
  const updateFilters = (patch: Partial<ComplianceReportFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
  };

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
                      {translateProviderToken(
                        "complianceReport",
                        item.report_type,
                      )}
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
        <div className="grid grid-cols-1 gap-5">
          <SectionCard
            title={t("provider.compliance.filtersTitle")}
            subtitle={t("provider.compliance.filtersSubtitle")}
          >
            <ComplianceFilters
              filters={filters}
              reportTypes={reportTypeOptions}
              years={yearOptions}
              activeFilters={activeFilters}
              resultCount={reports.length}
              isFetching={reportsQuery.isFetching}
              onChange={updateFilters}
              onReset={() => setFilters(initialComplianceReportFilters)}
            />
          </SectionCard>

          <SectionCard
            title={t("provider.compliance.registerTitle")}
            subtitle={t("provider.compliance.registerSubtitle")}
          >
            {reports.length === 0 ? (
              <EmptyState
                icon={ShieldCheck}
                title={
                  activeFilters
                    ? t("provider.compliance.emptyFilteredReportsTitle")
                    : t("provider.compliance.emptyReportsTitle")
                }
                description={
                  activeFilters
                    ? t("provider.compliance.emptyFilteredReportsDescription")
                    : t("provider.compliance.emptyReportsDescription")
                }
              />
            ) : (
              <div className="space-y-3">
                {reports.map((report) => (
                  <ReportCard key={report.id} report={report} />
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      ) : null}
    </div>
  );
}

function ComplianceFilters({
  filters,
  reportTypes,
  years,
  activeFilters,
  resultCount,
  isFetching,
  onChange,
  onReset,
}: {
  filters: ComplianceReportFilters;
  reportTypes: Array<{ value: string; label: string }>;
  years: Array<{ value: string; label: string }>;
  activeFilters: boolean;
  resultCount: number;
  isFetching: boolean;
  onChange: (patch: Partial<ComplianceReportFilters>) => void;
  onReset: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1.2fr,0.8fr,0.7fr,auto]">
        <label className="space-y-1">
          <span className="text-xs text-[var(--app-text-muted)] uppercase">
            {t("provider.compliance.reportType")}
          </span>
          <select
            value={filters.report_type}
            onChange={(event) => onChange({ report_type: event.target.value })}
            className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
          >
            <option value="">{t("provider.compliance.allReportTypes")}</option>
            {reportTypes.map((reportType) => (
              <option key={reportType.value} value={reportType.value}>
                {reportType.label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-xs text-[var(--app-text-muted)] uppercase">
            {t("provider.compliance.status")}
          </span>
          <select
            value={filters.status}
            onChange={(event) => onChange({ status: event.target.value })}
            className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
          >
            <option value="">{t("provider.compliance.allStatuses")}</option>
            {complianceReportStatuses.map((status) => (
              <option key={status} value={status}>
                {translateProviderToken("status", status)}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-xs text-[var(--app-text-muted)] uppercase">
            {t("provider.compliance.year")}
          </span>
          <select
            value={filters.year}
            onChange={(event) => onChange({ year: event.target.value })}
            className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
          >
            <option value="">{t("provider.compliance.allYears")}</option>
            {years.map((year) => (
              <option key={year.value} value={year.value}>
                {year.label}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-end">
          <button
            type="button"
            disabled={!activeFilters}
            onClick={onReset}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/6 px-4 py-2.5 text-sm text-[var(--app-text)] transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RotateCcw className="h-4 w-4" />
            {t("provider.compliance.resetFilters")}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/6 bg-black/10 px-4 py-3 text-sm text-[var(--app-text-muted)]">
        <span className="inline-flex items-center gap-2">
          <Filter className="h-4 w-4 text-[var(--app-primary)]" />
          {activeFilters
            ? t("provider.compliance.filteredReportsMeta", {
                count: resultCount,
              })
            : t("provider.compliance.unfilteredReportsMeta", {
                count: resultCount,
              })}
        </span>
        {isFetching ? (
          <span>{t("provider.common.loading")}</span>
        ) : null}
      </div>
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
            {translateProviderToken("complianceReport", report.report_type)} /{" "}
            {report.report_year}
          </div>
        </div>
        <StatusBadge status={report.status} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[var(--app-text-muted)]">
        <span>
          {report.submitted_at
            ? t("provider.compliance.submittedAt", {
                date: formatDate(report.submitted_at),
              })
            : t("provider.compliance.generatedAt", {
                date: formatDate(report.generated_at),
              })}
        </span>
        {report.generated_by_name ? (
          <span>
            {t("provider.compliance.generatedBy", {
              name: report.generated_by_name,
            })}
          </span>
        ) : null}
        {report.file_url ? (
          <a
            href={report.file_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[var(--app-primary)] hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {t("provider.compliance.openReport")}
          </a>
        ) : null}
      </div>
      {report.notes ? (
        <div className="mt-3 rounded-2xl border border-white/6 bg-white/[0.03] px-3 py-2 text-sm text-[var(--app-text-muted)]">
          {report.notes}
        </div>
      ) : null}
    </div>
  );
}
