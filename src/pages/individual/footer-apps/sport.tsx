import {
  Activity,
  BarChart3,
  Clapperboard,
  Radio,
  Users,
} from "lucide-react";
import { SportAppIcon } from "../../../footer-apps/icons";
import {
  useFooterAppQuery,
  useRemoveFooterAppItem,
  useSaveFooterAppItem,
} from "../../../hooks/footer-apps/useFooterApps";
import type {
  FooterSavedItem,
  FooterVisualCard,
  SportAppData,
} from "../../../types/footer-apps";
import { EmptyState, SectionCard, SectionHeader } from "../ui";
import {
  FooterAppFeaturedCard,
  FooterAppMetrics,
  FooterAppProviderBanner,
  FooterAppStatusSection,
  FooterAppVisualSection,
} from "./components";
import type {
  FooterAppConfig,
  FooterAppRuntime,
  FooterAppViewProps,
} from "./types";

const savedToCard = (
  item: FooterSavedItem,
): FooterVisualCard => ({
  id: item.external_id,
  title: item.title,
  subtitle: item.subtitle,
  description: "Saved from your sport workspace.",
  image_url: item.image_url,
  badge: "Saved",
  meta_primary: item.tab_id,
  meta_secondary: null,
  saved: true,
});

function SportFooterAppView({ activeTab, runtime }: FooterAppViewProps) {
  const sport = useFooterAppQuery<SportAppData>(runtime.apiRole, "sport");
  const saveItem = useSaveFooterAppItem(runtime.apiRole, "sport");
  const removeItem = useRemoveFooterAppItem(runtime.apiRole, "sport");
  const providerStatus = sport.data?.provider_status ?? null;
  const metrics = sport.data?.metrics ?? [];
  const savedItems = sport.data?.saved_items ?? [];

  const content =
    activeTab.id === "live"
      ? sport.data?.live ?? []
      : activeTab.id === "teams"
        ? sport.data?.teams ?? []
        : sport.data?.highlights ?? [];

  const toggleSaved = async (card: FooterVisualCard) => {
    if (card.saved) {
      await removeItem.mutateAsync(card.id);
      return;
    }

    await saveItem.mutateAsync({
      tab_id: activeTab.id,
      external_id: card.id,
      title: card.title,
      subtitle: card.subtitle,
      image_url: card.image_url,
      metadata_json: JSON.stringify({
        badge: card.badge,
        meta_primary: card.meta_primary,
        meta_secondary: card.meta_secondary,
      }),
    });
  };

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
      <FooterAppProviderBanner providerStatus={providerStatus} />
      <FooterAppMetrics metrics={metrics} />

      {activeTab.id === "scores" || activeTab.id === "fitness" ? null : (
        <FooterAppFeaturedCard
          title="Sport spotlight"
          description="The lead card for the active sport lane."
          card={sport.data?.featured ?? null}
          onToggleSaved={(card) => {
            void toggleSaved(card);
          }}
        />
      )}

      {activeTab.id === "scores" ? (
        <FooterAppStatusSection
          title="Scores"
          subtitle={activeTab.description}
          items={sport.data?.scores ?? []}
          emptyTitle="No scores available"
          emptyDescription="Connect a sport provider to load real live scores and fixtures."
        />
      ) : activeTab.id === "fitness" ? (
        <FooterAppStatusSection
          title="Fitness"
          subtitle={activeTab.description}
          items={sport.data?.fitness ?? []}
          emptyTitle="No fitness guidance yet"
          emptyDescription="Fitness plans and activity rows appear here when the provider is connected."
        />
      ) : (
        <FooterAppVisualSection
          title={activeTab.label}
          subtitle={activeTab.description}
          items={content}
          emptyTitle={`No ${activeTab.label.toLowerCase()} content yet`}
          emptyDescription="Connect a sport provider to load real content for this lane."
          onToggleSaved={(card) => {
            void toggleSaved(card);
          }}
        />
      )}

      <SectionCard>
        <SectionHeader
          title="Saved sport items"
          subtitle="Pinned sport cards remain tied to this workspace."
        />
        {savedItems.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {savedItems.map((item) => {
              const card = savedToCard(item);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    void toggleSaved(card);
                  }}
                  className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4 text-left transition hover:border-slate-200"
                >
                  <p className="text-sm font-black tracking-tight text-slate-900">
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                    {item.tab_id}
                  </p>
                  {item.subtitle ? (
                    <p className="mt-2 text-sm text-slate-600">{item.subtitle}</p>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title="No saved sport items"
            description="Use the bookmark button on any sport card to keep it here."
          />
        )}
      </SectionCard>
    </div>
  );
}

export const sportFooterAppConfig = (
  runtime: FooterAppRuntime,
): FooterAppConfig => {
  const baseRoute = `${runtime.routePrefix}/apps/sport`;

  return {
    id: "sport",
    icon: SportAppIcon,
    eyebrow: "Sport Workspace",
    title: "Sport",
    description:
      "A route-backed sport workspace for live coverage, scores, teams, highlights, and fitness guidance.",
    tone: "sky",
    routeBase: baseRoute,
    settingsRoute: runtime.settingsRoute,
    runtime,
    tabs: [
      {
        id: "live",
        label: "Live",
        icon: Radio,
        description:
          "Live match and event cards returned by the configured sport provider.",
        route: `${baseRoute}/live`,
      },
      {
        id: "scores",
        label: "Scores",
        icon: BarChart3,
        description:
          "Score rows, fixtures, and match-state updates from the connected provider.",
        route: `${baseRoute}/scores`,
      },
      {
        id: "teams",
        label: "Teams",
        icon: Users,
        description:
          "Teams, rosters, and club discovery cards from the sport provider.",
        route: `${baseRoute}/teams`,
      },
      {
        id: "highlights",
        label: "Highlights",
        icon: Clapperboard,
        description:
          "Highlight reels and recap cards from the connected sport provider.",
        route: `${baseRoute}/highlights`,
      },
      {
        id: "fitness",
        label: "Fitness",
        icon: Activity,
        description:
          "Fitness rows and training guidance for the active workspace.",
        route: `${baseRoute}/fitness`,
      },
    ],
    Component: (props) => <SportFooterAppView {...props} runtime={runtime} />,
  };
};
