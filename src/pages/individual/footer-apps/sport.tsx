import {
  Activity,
  BarChart3,
  Clapperboard,
  Radio,
  Users,
} from "lucide-react";
import { SportAppIcon } from "../../../footer-apps/icons";
import { useFooterAppQuery } from "../../../hooks/footer-apps/useFooterApps";
import type {
  FooterSavedItem,
  FooterVisualCard,
} from "../../../types/footer-apps";
import {
  FooterAppActionError,
  FooterAppFeaturedCard,
  FooterAppMetrics,
  FooterAppProviderBanner,
  FooterAppQueryState,
  FooterAppSavedItemsSection,
  FooterAppStatusSection,
  FooterAppVisualSection,
} from "./components";
import type {
  FooterAppConfig,
  FooterAppRuntime,
  FooterAppViewProps,
} from "./types";
import { useFooterSavedItemActions } from "./useFooterSavedItemActions";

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

function SportFooterAppView({
  activeTab,
  runtime,
  selectedSavedItemId,
}: FooterAppViewProps) {
  const sport = useFooterAppQuery(runtime.apiRole, "sport");
  const savedActions = useFooterSavedItemActions({
    role: runtime.apiRole,
    appId: "sport",
    activeTabId: activeTab.id,
  });
  const providerStatus = sport.data?.provider_status ?? null;
  const metrics = sport.data?.metrics ?? [];
  const savedItems = sport.data?.saved_items ?? [];

  const content =
    activeTab.id === "live"
      ? sport.data?.live ?? []
      : activeTab.id === "teams"
        ? sport.data?.teams ?? []
        : sport.data?.highlights ?? [];

  if (sport.isLoading || sport.isError) {
    return (
      <FooterAppQueryState
        isLoading={sport.isLoading}
        isError={sport.isError}
        onRetry={() => {
          void sport.refetch();
        }}
        title="Sport is unavailable"
        description="We couldn't load your sport footer app right now."
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
      <FooterAppProviderBanner providerStatus={providerStatus} />
      <FooterAppMetrics metrics={metrics} />
      <FooterAppActionError
        error={savedActions.actionError}
        onRetry={savedActions.retryLastAction}
        onDismiss={savedActions.resetActionError}
      />

      {activeTab.id === "scores" || activeTab.id === "fitness" ? null : (
        <FooterAppFeaturedCard
          title="Sport spotlight"
          description="The lead card for the active sport lane."
          card={sport.data?.featured ?? null}
          onToggleSaved={savedActions.toggleSaved}
          savedActionState={savedActions.actionState}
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
          onToggleSaved={savedActions.toggleSaved}
          savedActionState={savedActions.actionState}
        />
      )}

      <FooterAppSavedItemsSection
        title="Saved sport items"
        subtitle="Pinned sport cards remain tied to this workspace."
        items={savedItems}
        emptyTitle="No saved sport items"
        emptyDescription="Use the bookmark button on a sport card to keep it here."
        toCard={savedToCard}
        onToggleSaved={savedActions.toggleSaved}
        savedActionState={savedActions.actionState}
        selectedItemId={selectedSavedItemId}
      />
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
