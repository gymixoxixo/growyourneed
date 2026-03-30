import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Globe2, Sparkles } from "lucide-react";
import toast from "react-hot-toast";
import { providerGet, providerPatch } from "../api";
import {
  EmptyState,
  PageLoader,
  SectionCard,
  StatusBadge,
  formatNumber,
} from "../ui";

interface MarketplaceModule {
  key: string;
  label: string;
  description: string;
  category: string;
  featured: boolean;
  badge?: string | null;
  tagline?: string | null;
  plan_availability: string[];
  enabled_count: number;
  adoption_rate: number;
}

interface MarketplaceOverview {
  totalSchools: number;
  modules: MarketplaceModule[];
  featured: MarketplaceModule[];
}

export default function ProviderMarketplace() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["provider", "marketplace"],
    queryFn: () =>
      providerGet<MarketplaceOverview>("/provider/marketplace/overview"),
  });

  const updateModule = useMutation({
    mutationFn: (payload: { key: string; featured: boolean }) =>
      providerPatch(`/provider/marketplace/modules/${payload.key}`, {
        featured: payload.featured,
      }),
    onSuccess: async () => {
      toast.success("Marketplace updated");
      await queryClient.invalidateQueries({ queryKey: ["provider", "marketplace"] });
    },
    onError: () => toast.error("Unable to update marketplace"),
  });

  if (isLoading || !data) {
    return <PageLoader />;
  }

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.2fr,0.9fr]">
        <SectionCard
          title="Module Catalog"
          subtitle={`Adoption and merchandising across ${formatNumber(data.totalSchools)} schools.`}
        >
          {data.modules.length === 0 ? (
            <EmptyState
              icon={Globe2}
              title="No marketplace modules"
              description="Provider-managed module metadata will appear here once the catalog is initialized."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {data.modules.map((module) => (
                <div
                  key={module.key}
                  className="rounded-[1.75rem] border border-white/6 bg-white/[0.03] p-5"
                >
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
                      <div className="text-[var(--app-text-muted)]">Enabled</div>
                      <div className="mt-1 text-lg font-semibold text-[var(--app-text)]">
                        {formatNumber(module.enabled_count)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[var(--app-text-muted)]">Adoption</div>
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
                    onClick={() =>
                      updateModule.mutate({
                        key: module.key,
                        featured: !module.featured,
                      })
                    }
                    className="mt-4 inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-black/10 px-4 py-2.5 text-sm text-[var(--app-text)] transition hover:bg-black/20"
                  >
                    <Sparkles className="h-4 w-4" />
                    {module.featured ? "Remove featured" : "Feature module"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Featured Modules"
          subtitle="Modules currently elevated in the provider marketplace."
        >
          {data.featured.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="No featured modules"
              description="Mark any module as featured to promote it in the marketplace surface."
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
      </div>
    </div>
  );
}
