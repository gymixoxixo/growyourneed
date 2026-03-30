import { useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { providerGet } from "../api";
import {
  EmptyState,
  MetricCard,
  PageLoader,
  SectionCard,
  StatusBadge,
  formatDate,
  formatNumber,
} from "../ui";

interface ComplianceOverview {
  summary: {
    total_reports: number;
    submitted_reports: number;
    generated_reports: number;
    pending_reports: number;
    error_reports: number;
  };
  missing_reports: number;
  recentActivity: Array<{
    id: string;
    report_type: string;
    report_year: string;
    status: string;
    school_name?: string | null;
    submitted_at?: string | null;
    generated_at: string;
  }>;
  reportTypeBreakdown: Array<{
    report_type: string;
    submitted: number;
    generated: number;
    pending: number;
    errors: number;
  }>;
  currentYear: string;
}

interface ComplianceReport {
  id: string;
  report_type: string;
  report_year: string;
  status: string;
  school_name?: string | null;
  submitted_at?: string | null;
  generated_at: string;
}

export default function ProviderCompliance() {
  const { data, isLoading } = useQuery({
    queryKey: ["provider", "compliance"],
    queryFn: async () => {
      const [overview, reports] = await Promise.all([
        providerGet<ComplianceOverview>("/provider/compliance/overview"),
        providerGet<ComplianceReport[]>("/provider/compliance/reports"),
      ]);
      return { overview, reports };
    },
  });

  if (isLoading || !data) {
    return <PageLoader />;
  }

  const { overview, reports } = data;

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
        <MetricCard
          label="Total Reports"
          value={formatNumber(overview.summary.total_reports)}
          meta={`${overview.currentYear} operating year`}
          icon={ShieldCheck}
          tone="cyan"
        />
        <MetricCard
          label="Submitted"
          value={formatNumber(overview.summary.submitted_reports)}
          meta={`${formatNumber(overview.summary.generated_reports)} generated`}
          icon={ShieldCheck}
          tone="emerald"
        />
        <MetricCard
          label="Pending"
          value={formatNumber(overview.summary.pending_reports)}
          meta={`${formatNumber(overview.summary.error_reports)} errored`}
          icon={ShieldCheck}
          tone="gold"
        />
        <MetricCard
          label="Missing"
          value={formatNumber(overview.missing_reports)}
          meta="Expected provider-wide obligations"
          icon={ShieldCheck}
          tone="rose"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[0.95fr,1.2fr]">
        <SectionCard
          title="Report Coverage"
          subtitle="Submission posture across each compliance export type."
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
                  <StatusBadge status={`${item.submitted} submitted`} />
                </div>
                <div className="mt-3 grid grid-cols-3 gap-3 text-xs text-[var(--app-text-muted)]">
                  <div>{formatNumber(item.generated)} generated</div>
                  <div>{formatNumber(item.pending)} pending</div>
                  <div>{formatNumber(item.errors)} errors</div>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Recent Reports"
          subtitle="Cross-school compliance exports and submissions."
        >
          {reports.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="No compliance exports"
              description="As schools generate and submit required reports, the provider stream will appear here."
            />
          ) : (
            <div className="space-y-3">
              {reports.slice(0, 12).map((report) => (
                <div
                  key={report.id}
                  className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-[var(--app-text)]">
                        {report.school_name || "Unknown school"}
                      </div>
                      <div className="mt-1 text-sm text-[var(--app-text-muted)]">
                        {report.report_type.replace(/_/g, " ")} · {report.report_year}
                      </div>
                    </div>
                    <StatusBadge status={report.status} />
                  </div>
                  <div className="mt-3 text-xs text-[var(--app-text-muted)]">
                    {report.submitted_at
                      ? `Submitted ${formatDate(report.submitted_at)}`
                      : `Generated ${formatDate(report.generated_at)}`}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
