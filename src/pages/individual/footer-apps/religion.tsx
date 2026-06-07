import {
  BookOpen,
  Clapperboard,
  Clock3,
  Compass,
  Heart,
} from "lucide-react";
import { ReligionAppIcon } from "../../../footer-apps/icons";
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
  description: "Saved from your religion workspace.",
  image_url: item.image_url,
  badge: "Saved",
  meta_primary: item.tab_id,
  meta_secondary: null,
  saved: true,
});

function ReligionFooterAppView({
  activeTab,
  runtime,
  selectedSavedItemId,
}: FooterAppViewProps) {
  const religion = useFooterAppQuery(runtime.apiRole, "religion");
  const savedActions = useFooterSavedItemActions({
    role: runtime.apiRole,
    appId: "religion",
    activeTabId: activeTab.id,
  });
  const providerStatus = religion.data?.provider_status ?? null;
  const metrics = religion.data?.metrics ?? [];
  const savedItems = religion.data?.saved_items ?? [];

  const content =
    activeTab.id === "prayer"
      ? religion.data?.prayer ?? []
      : activeTab.id === "quran"
        ? religion.data?.quran ?? []
        : activeTab.id === "duas"
          ? religion.data?.duas ?? []
          : religion.data?.lectures ?? [];

  if (religion.isLoading || religion.isError) {
    return (
      <FooterAppQueryState
        isLoading={religion.isLoading}
        isError={religion.isError}
        onRetry={() => {
          void religion.refetch();
        }}
        title="Religion is unavailable"
        description="We couldn't load your religion footer app right now."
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

      {activeTab.id === "qibla" ? null : (
        <FooterAppFeaturedCard
          title="Featured guidance"
          description="The lead card for the active religion lane."
          card={religion.data?.featured ?? null}
          onToggleSaved={savedActions.toggleSaved}
          savedActionState={savedActions.actionState}
        />
      )}

      {activeTab.id === "qibla" ? (
        <FooterAppStatusSection
          title="Qibla utility"
          subtitle={activeTab.description}
          items={religion.data?.qibla ?? []}
          emptyTitle="No qibla guidance yet"
          emptyDescription="Connect a religion provider to load real qibla and direction utilities."
        />
      ) : (
        <FooterAppVisualSection
          title={activeTab.label}
          subtitle={activeTab.description}
          items={content}
          emptyTitle={`No ${activeTab.label.toLowerCase()} content yet`}
          emptyDescription="Connect a religion provider to load real content for this lane."
          onToggleSaved={savedActions.toggleSaved}
          savedActionState={savedActions.actionState}
        />
      )}

      <FooterAppSavedItemsSection
        title="Saved religion items"
        subtitle="Pinned guidance stays attached to this workspace."
        items={savedItems}
        emptyTitle="No saved religion items"
        emptyDescription="Use the bookmark button on a religion card to keep it here."
        toCard={savedToCard}
        onToggleSaved={savedActions.toggleSaved}
        savedActionState={savedActions.actionState}
        selectedItemId={selectedSavedItemId}
      />
    </div>
  );
}

export const religionFooterAppConfig = (
  runtime: FooterAppRuntime,
): FooterAppConfig => {
  const baseRoute = `${runtime.routePrefix}/apps/religion`;

  return {
    id: "religion",
    icon: ReligionAppIcon,
    eyebrow: "Religion Workspace",
    title: "Religion",
    description:
      "A route-backed faith workspace for prayer, Quran, duas, lectures, and qibla utilities.",
    tone: "emerald",
    routeBase: baseRoute,
    settingsRoute: runtime.settingsRoute,
    runtime,
    tabs: [
      {
        id: "prayer",
        label: "Prayer",
        icon: Clock3,
        description:
          "Prayer schedules, reminders, and daily guidance from the configured provider.",
        route: `${baseRoute}/prayer`,
      },
      {
        id: "quran",
        label: "Quran",
        icon: BookOpen,
        description:
          "Quran reading and listening cards surfaced by the connected provider.",
        route: `${baseRoute}/quran`,
      },
      {
        id: "duas",
        label: "Duas",
        icon: Heart,
        description:
          "Supplications and saved dua collections for the active workspace.",
        route: `${baseRoute}/duas`,
      },
      {
        id: "lectures",
        label: "Lectures",
        icon: Clapperboard,
        description:
          "Lecture videos and learning content from the configured religion provider.",
        route: `${baseRoute}/lectures`,
      },
      {
        id: "qibla",
        label: "Qibla",
        icon: Compass,
        description:
          "Direction and prayer-orientation utilities returned by the provider.",
        route: `${baseRoute}/qibla`,
      },
    ],
    Component: (props) => (
      <ReligionFooterAppView {...props} runtime={runtime} />
    ),
  };
};
