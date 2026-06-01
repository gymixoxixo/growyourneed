import {
  Clapperboard,
  Monitor,
  Sparkles,
  Tv,
} from "lucide-react";
import { MediaAppIcon } from "../../../footer-apps/icons";
import {
  useFooterAppQuery,
  useRemoveFooterAppItem,
  useSaveFooterAppItem,
} from "../../../hooks/footer-apps/useFooterApps";
import type {
  FooterSavedItem,
  FooterVisualCard,
  MediaAppData,
} from "../../../types/footer-apps";
import { EmptyState, SectionCard, SectionHeader } from "../ui";
import {
  FooterAppFeaturedCard,
  FooterAppMetrics,
  FooterAppProviderBanner,
  FooterAppVisualSection,
} from "./components";
import type {
  FooterAppConfig,
  FooterAppRuntime,
  FooterAppViewProps,
} from "./types";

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

function MediaFooterAppView({ activeTab, runtime }: FooterAppViewProps) {
  const media = useFooterAppQuery<MediaAppData>(runtime.apiRole, "media");
  const saveItem = useSaveFooterAppItem(runtime.apiRole, "media");
  const removeItem = useRemoveFooterAppItem(runtime.apiRole, "media");
  const providerStatus = media.data?.provider_status ?? null;
  const metrics = media.data?.metrics ?? [];
  const savedItems = media.data?.saved_items ?? [];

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

      {activeTab.id !== "live-tv" ? (
        <FooterAppFeaturedCard
          title="Featured pick"
          description="The lead title for the active media lane."
          card={media.data?.featured ?? null}
          onToggleSaved={(card) => {
            void toggleSaved(card);
          }}
        />
      ) : null}

      {activeTab.id === "live-tv" ? (
        <FooterAppVisualSection
          title="Live channels"
          subtitle="Real live-TV cards appear here when the media provider is connected."
          items={channelCards}
          emptyTitle="No live channels yet"
          emptyDescription="Connect a live media provider to populate this channel grid."
          onToggleSaved={(card) => {
            void toggleSaved(card);
          }}
        />
      ) : (
        <FooterAppVisualSection
          title={activeTab.label}
          subtitle={activeTab.description}
          items={content}
          emptyTitle={`No ${activeTab.label.toLowerCase()} available yet`}
          emptyDescription="Connect a media provider to load real content for this lane."
          onToggleSaved={(card) => {
            void toggleSaved(card);
          }}
        />
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.2fr,0.8fr]">
        <FooterAppVisualSection
          title="Continue watching"
          subtitle="Resume items you decided to keep close to the top of the media hub."
          items={media.data?.continue_watching ?? []}
          emptyTitle="No continue-watching items"
          emptyDescription="Once a connected provider returns progress data, it will appear here."
          onToggleSaved={(card) => {
            void toggleSaved(card);
          }}
        />

        <SectionCard>
          <SectionHeader
            title="Saved picks"
            subtitle="Pinned titles remain tied to this workspace."
          />
          {savedItems.length > 0 ? (
            <div className="space-y-3">
              {savedItems.map((item) => {
                const card = savedToCard(item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      void toggleSaved(card);
                    }}
                    className="w-full rounded-2xl border border-slate-100 bg-slate-50/80 p-4 text-left transition hover:border-slate-200"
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
              title="No saved picks yet"
              description="Use the bookmark button on any media card to keep it in this list."
            />
          )}
        </SectionCard>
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
