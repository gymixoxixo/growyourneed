import {
  Clapperboard,
  Monitor,
  Sparkles,
  Tv,
} from "lucide-react";
import { MediaAppIcon } from "../../../footer-apps/icons";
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
  FooterAppVisualSection,
} from "./components";
import type {
  FooterAppConfig,
  FooterAppRuntime,
  FooterAppViewProps,
} from "./types";
import { useFooterSavedItemActions } from "./useFooterSavedItemActions";

const savedToCard = (item: FooterSavedItem): FooterVisualCard => ({
  id: item.external_id,
  title: item.title,
  subtitle: item.subtitle,
  description: "Saved from your media workspace.",
  image_url: item.image_url,
  badge: "Saved",
  meta_primary: item.tab_id,
  meta_secondary: null,
  saved: true,
});

function MediaFooterAppView({
  activeTab,
  runtime,
  selectedSavedItemId,
}: FooterAppViewProps) {
  const media = useFooterAppQuery(runtime.apiRole, "media");
  const savedActions = useFooterSavedItemActions({
    role: runtime.apiRole,
    appId: "media",
    activeTabId: activeTab.id,
  });
  const providerStatus = media.data?.provider_status ?? null;
  const metrics = media.data?.metrics ?? [];
  const savedItems = media.data?.saved_items ?? [];

  if (media.isLoading || media.isError) {
    return (
      <FooterAppQueryState
        isLoading={media.isLoading}
        isError={media.isError}
        onRetry={() => {
          void media.refetch();
        }}
        title="Media is unavailable"
        description="We couldn't load your media footer app right now."
      />
    );
  }

  const content =
    activeTab.id === "movies"
      ? media.data?.movies ?? []
      : activeTab.id === "series"
        ? media.data?.series ?? []
        : activeTab.id === "anime"
          ? media.data?.anime ?? []
          : [];

  const channelCards =
    media.data?.channels.map((channel) => ({
      id: channel.id,
      title: channel.name,
      subtitle: channel.category,
      description: channel.description,
      image_url: channel.logo_url,
      badge: channel.stream_url ? "Live" : "Preview",
      meta_primary: channel.category,
      meta_secondary: channel.stream_url ? "Streaming available" : "Metadata only",
      saved: channel.saved,
    })) ?? [];

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
      <FooterAppProviderBanner providerStatus={providerStatus} />
      <FooterAppMetrics metrics={metrics} />
      <FooterAppActionError
        error={savedActions.actionError}
        onRetry={savedActions.retryLastAction}
        onDismiss={savedActions.resetActionError}
      />

      {activeTab.id !== "live-tv" ? (
        <FooterAppFeaturedCard
          title="Featured pick"
          description="The lead title for the active media lane."
          card={media.data?.featured ?? null}
          onToggleSaved={savedActions.toggleSaved}
          savedActionState={savedActions.actionState}
        />
      ) : null}

      {activeTab.id === "live-tv" ? (
        <FooterAppVisualSection
          title="Live channels"
          subtitle="Real live-TV cards appear here when the media provider is connected."
          items={channelCards}
          emptyTitle="No live channels yet"
          emptyDescription="Connect a live media provider to populate this channel grid."
          onToggleSaved={savedActions.toggleSaved}
          savedActionState={savedActions.actionState}
        />
      ) : (
        <FooterAppVisualSection
          title={activeTab.label}
          subtitle={activeTab.description}
          items={content}
          emptyTitle={`No ${activeTab.label.toLowerCase()} available yet`}
          emptyDescription="Connect a media provider to load real content for this lane."
          onToggleSaved={savedActions.toggleSaved}
          savedActionState={savedActions.actionState}
        />
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.2fr,0.8fr]">
        <FooterAppVisualSection
          title="Continue watching"
          subtitle="Resume items you decided to keep close to the top of the media hub."
          items={media.data?.continue_watching ?? []}
          emptyTitle="No continue-watching items"
          emptyDescription="Once a connected provider returns progress data, it will appear here."
          onToggleSaved={savedActions.toggleSaved}
          savedActionState={savedActions.actionState}
        />

        <FooterAppSavedItemsSection
          title="Saved picks"
          subtitle="Pinned titles remain tied to this workspace."
          items={savedItems}
          emptyTitle="No saved picks yet"
          emptyDescription="Use the bookmark button on a media card to keep it in this list."
          toCard={savedToCard}
          onToggleSaved={savedActions.toggleSaved}
          savedActionState={savedActions.actionState}
          selectedItemId={selectedSavedItemId}
          layout="stack"
        />
      </div>
    </div>
  );
}

export const mediaFooterAppConfig = (
  runtime: FooterAppRuntime,
): FooterAppConfig => {
  const baseRoute = `${runtime.routePrefix}/apps/media`;

  return {
    id: "media",
    icon: MediaAppIcon,
    eyebrow: "Media Workspace",
    title: "Media",
    description:
      "An entertainment hub with route-backed tabs for movies, series, anime, and live TV.",
    tone: "indigo",
    routeBase: baseRoute,
    settingsRoute: runtime.settingsRoute,
    runtime,
    tabs: [
      {
        id: "movies",
        label: "Movies",
        icon: Clapperboard,
        description:
          "Feature films and premium movie collections from the configured provider.",
        route: `${baseRoute}/movies`,
      },
      {
        id: "series",
        label: "Series",
        icon: Tv,
        description:
          "Serialized shows and episodic content surfaced for the active workspace.",
        route: `${baseRoute}/series`,
      },
      {
        id: "anime",
        label: "Anime",
        icon: Sparkles,
        description:
          "Anime discovery and saved titles in the same shell experience.",
        route: `${baseRoute}/anime`,
      },
      {
        id: "live-tv",
        label: "Live TV",
        icon: Monitor,
        description:
          "Channel cards and live-program surfaces from the configured provider.",
        route: `${baseRoute}/live-tv`,
      },
    ],
    Component: (props) => <MediaFooterAppView {...props} runtime={runtime} />,
  };
};
