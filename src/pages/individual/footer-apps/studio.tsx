import {
  Code2,
  FileText,
  Image,
  Sparkles,
  Video,
} from "lucide-react";
import { StudioAppIcon } from "../../../footer-apps/icons";
import {
  useFooterAppQuery,
  useRemoveFooterAppItem,
  useSaveFooterAppItem,
} from "../../../hooks/footer-apps/useFooterApps";
import type {
  FooterSavedItem,
  FooterVisualCard,
  StudioAppData,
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

const savedToCard = (item: FooterSavedItem): FooterVisualCard => ({
  id: item.external_id,
  title: item.title,
  subtitle: item.subtitle,
  description: "Saved from your studio workspace.",
  image_url: item.image_url,
  badge: "Pinned",
  meta_primary: item.tab_id,
  meta_secondary: null,
  saved: true,
});

function StudioFooterAppView({ activeTab, runtime }: FooterAppViewProps) {
  const studio = useFooterAppQuery<StudioAppData>(runtime.apiRole, "studio");
  const saveItem = useSaveFooterAppItem(runtime.apiRole, "studio");
  const removeItem = useRemoveFooterAppItem(runtime.apiRole, "studio");
  const savedItems = studio.data?.saved_items ?? [];
  const providerStatus = studio.data?.provider_status ?? null;
  const metrics = studio.data?.metrics ?? [];

  const content =
    activeTab.id === "canva"
      ? studio.data?.canva ?? []
      : activeTab.id === "images"
        ? studio.data?.images ?? []
        : activeTab.id === "video"
          ? studio.data?.video ?? []
          : activeTab.id === "coder"
            ? studio.data?.coder ?? []
            : studio.data?.office ?? [];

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

      <FooterAppFeaturedCard
        title="Studio spotlight"
        description="The main workspace card for the active studio mode."
        card={studio.data?.featured ?? null}
        onToggleSaved={(card) => {
          void toggleSaved(card);
        }}
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.1fr,0.9fr]">
        <FooterAppVisualSection
          title={activeTab.label}
          subtitle={activeTab.description}
          items={content}
          emptyTitle={`No ${activeTab.label.toLowerCase()} tools available yet`}
          emptyDescription="Connect a studio provider to load real workspaces for this mode."
          onToggleSaved={(card) => {
            void toggleSaved(card);
          }}
        />

        <FooterAppStatusSection
          title="Recent projects"
          subtitle="The most recent studio workspaces and provider-side project activity."
          items={studio.data?.recent_projects ?? []}
          emptyTitle="No recent projects"
          emptyDescription="Recent project activity appears here once the studio provider is connected."
        />
      </div>

      <SectionCard>
        <SectionHeader
          title="Pinned studio items"
          subtitle="Saved studio cards remain attached to this workspace."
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
            title="Nothing pinned yet"
            description="Use the bookmark button on any studio card to keep it close."
          />
        )}
      </SectionCard>
    </div>
  );
}

export const studioFooterAppConfig = (
  runtime: FooterAppRuntime,
): FooterAppConfig => {
  const baseRoute = `${runtime.routePrefix}/apps/studio`;

  return {
    id: "studio",
    icon: StudioAppIcon,
    eyebrow: "Studio Workspace",
    title: "Studio",
    description:
      "A creative suite shell with real route-backed modes for Canva, images, video, coder, and office.",
    tone: "violet",
    routeBase: baseRoute,
    settingsRoute: runtime.settingsRoute,
    runtime,
    tabs: [
      {
        id: "canva",
        label: "Canva",
        icon: Sparkles,
        description:
          "Design boards, layout kits, and creative canvases from the connected studio provider.",
        route: `${baseRoute}/canva`,
      },
      {
        id: "images",
        label: "Images",
        icon: Image,
        description:
          "Image generation, edits, and asset surfaces from the connected provider.",
        route: `${baseRoute}/images`,
      },
      {
        id: "video",
        label: "Video",
        icon: Video,
        description:
          "Video workflows, scenes, and creator tools connected to the studio provider.",
        route: `${baseRoute}/video`,
      },
      {
        id: "coder",
        label: "Coder",
        icon: Code2,
        description:
          "Code workspace surfaces and technical projects managed by the provider.",
        route: `${baseRoute}/coder`,
      },
      {
        id: "office",
        label: "Office",
        icon: FileText,
        description:
          "Document, slide, and productivity workspaces from the studio suite.",
        route: `${baseRoute}/office`,
      },
    ],
    Component: (props) => <StudioFooterAppView {...props} runtime={runtime} />,
  };
};
