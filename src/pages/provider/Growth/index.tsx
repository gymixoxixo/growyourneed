import { useQuery } from "@tanstack/react-query";
import { Globe2, Sparkles, TrendingUp } from "lucide-react";
import { providerGet } from "../api";
import {
  MetricCard,
  PageLoader,
  SectionCard,
  formatNumber,
} from "../ui";

interface GrowthOverview {
  funnel: {
    inquiries: number;
    applications: number;
    acceptedApplications: number;
    activeEnrollments: number;
    schoolsCreated: number;
    individualRegistrations: number;
  };
  sourceMix: Array<{ source: string; count: number }>;
  trends: Array<{
    month: string;
    inquiries: number;
    applications: number;
    enrollments: number;
    schools: number;
    individuals: number;
  }>;
  recentPipeline: Array<{
    id: string;
    type: string;
    label: string;
    plan: string;
    created_at: string;
  }>;
}

export default function ProviderGrowth() {
  const { data, isLoading } = useQuery({
    queryKey: ["provider", "growth"],
    queryFn: () => providerGet<GrowthOverview>("/provider/growth/overview"),
  });

  if (isLoading || !data) {
    return <PageLoader />;
  }

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
        <MetricCard
          label="Inquiries"
          value={formatNumber(data.funnel.inquiries)}
          meta={`${formatNumber(data.funnel.applications)} applications`}
          icon={TrendingUp}
          tone="cyan"
        />
        <MetricCard
          label="Accepted"
          value={formatNumber(data.funnel.acceptedApplications)}
          meta={`${formatNumber(data.funnel.activeEnrollments)} enrollments`}
          icon={Sparkles}
          tone="emerald"
        />
        <MetricCard
          label="Schools Created"
          value={formatNumber(data.funnel.schoolsCreated)}
          meta="Provider-led tenant wins"
          icon={Globe2}
          tone="gold"
        />
        <MetricCard
          label="Individuals"
          value={formatNumber(data.funnel.individualRegistrations)}
          meta="Direct customer accounts"
          icon={Sparkles}
          tone="violet"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.15fr,0.95fr]">
        <SectionCard
          title="Funnel Trend"
          subtitle="Monthly acquisition, admission, and activation flow."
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
                    {formatNumber(point.inquiries)} → {formatNumber(point.applications)} →{" "}
                    {formatNumber(point.enrollments)}
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-5 gap-2 text-center text-[11px] text-[var(--app-text-muted)]">
                  <div>
                    <div className="font-medium text-[var(--app-text)]">
                      {formatNumber(point.inquiries)}
                    </div>
                    <div>Inquiries</div>
                  </div>
                  <div>
                    <div className="font-medium text-[var(--app-text)]">
                      {formatNumber(point.applications)}
                    </div>
                    <div>Apps</div>
                  </div>
                  <div>
                    <div className="font-medium text-[var(--app-text)]">
                      {formatNumber(point.enrollments)}
                    </div>
                    <div>Enroll</div>
                  </div>
                  <div>
                    <div className="font-medium text-[var(--app-text)]">
                      {formatNumber(point.schools)}
                    </div>
                    <div>Schools</div>
                  </div>
                  <div>
                    <div className="font-medium text-[var(--app-text)]">
                      {formatNumber(point.individuals)}
                    </div>
                    <div>Individuals</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        <div className="space-y-5">
          <SectionCard
            title="Source Mix"
            subtitle="Where provider demand is entering the top of the funnel."
          >
            <div className="space-y-3">
              {data.sourceMix.map((source) => (
                <div
                  key={source.source}
                  className="flex items-center justify-between rounded-[1.5rem] border border-white/6 bg-black/10 px-4 py-3"
                >
                  <span className="text-sm capitalize text-[var(--app-text)]">
                    {source.source.replace(/_/g, " ")}
                  </span>
                  <span className="text-sm text-[var(--app-text-muted)]">
                    {formatNumber(source.count)}
                  </span>
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            title="Recent Pipeline"
            subtitle="New schools and direct customers entering service."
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
                        {item.type} · {item.plan}
                      </div>
                    </div>
                    <div className="text-xs text-[var(--app-text-muted)]">
                      {new Date(item.created_at).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
