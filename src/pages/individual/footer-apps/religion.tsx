import {
  BookOpen,
  Clapperboard,
  Clock3,
  Compass,
  Heart,
} from "lucide-react";
import { ReligionAppIcon } from "../../../footer-apps/icons";
import {
  useFooterAppQuery,
  useRemoveFooterAppItem,
  useSaveFooterAppItem,
} from "../../../hooks/footer-apps/useFooterApps";
import type {
  FooterSavedItem,
  FooterVisualCard,
  ReligionAppData,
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
  description: "Saved from your religion workspace.",
  image_url: item.image_url,
  badge: "Saved",
  meta_primary: item.tab_id,
  meta_secondary: null,
  saved: true,
});

function ReligionFooterAppView({ activeTab, runtime }: FooterAppViewProps) {
  const religion = useFooterAppQuery<ReligionAppData>(
    runtime.apiRole,
    "religion",
  );
  const saveItem = useSaveFooterAppItem(runtime.apiRole, "religion");
  const removeItem = useRemoveFooterAppItem(runtime.apiRole, "religion");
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

      {activeTab.id === "qibla" ? null : (
        <FooterAppFeaturedCard
          title="Featured guidance"
          description="The lead card for the active religion lane."
          card={religion.data?.featured ?? null}
          onToggleSaved={(card) => {
            void toggleSaved(card);
          }}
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
          onToggleSaved={(card) => {
            void toggleSaved(card);
          }}
        />
      )}

      <SectionCard>
        <SectionHeader
          title="Saved religion items"
          subtitle="Pinned guidance stays attached to this workspace."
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
            title="No saved religion items"
            description="Use the bookmark button on any religion card to keep it here."
          />
        )}
      </SectionCard>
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
