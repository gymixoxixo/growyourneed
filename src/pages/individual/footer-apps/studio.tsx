import {
  Code2,
  FileText,
  Image,
  Sparkles,
  Video,
} from "lucide-react";
import { StudioAppIcon } from "../../../footer-apps/icons";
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

function StudioFooterAppView({
  activeTab,
  runtime,
  selectedSavedItemId,
}: FooterAppViewProps) {
  const studio = useFooterAppQuery(runtime.apiRole, "studio");
  const savedActions = useFooterSavedItemActions({
    role: runtime.apiRole,
    appId: "studio",
    activeTabId: activeTab.id,
  });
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

  if (studio.isLoading || studio.isError) {
    return (
      <FooterAppQueryState
        isLoading={studio.isLoading}
        isError={studio.isError}
        onRetry={() => {
          void studio.refetch();
        }}
        title="Studio is unavailable"
        description="We couldn't load your studio footer app right now."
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

      <FooterAppFeaturedCard
        title="Studio spotlight"
        description="The main workspace card for the active studio mode."
        card={studio.data?.featured ?? null}
        onToggleSaved={savedActions.toggleSaved}
        savedActionState={savedActions.actionState}
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.1fr,0.9fr]">
        <FooterAppVisualSection
          title={activeTab.label}
          subtitle={activeTab.description}
          items={content}
          emptyTitle={`No ${activeTab.label.toLowerCase()} tools available yet`}
          emptyDescription="Connect a studio provider to load real workspaces for this mode."
          onToggleSaved={savedActions.toggleSaved}
          savedActionState={savedActions.actionState}
        />

        <FooterAppStatusSection
          title="Recent projects"
          subtitle="The most recent studio workspaces and provider-side project activity."
          items={studio.data?.recent_projects ?? []}
          emptyTitle="No recent projects"
          emptyDescription="Recent project activity appears here once the studio provider is connected."
        />
      </div>

      <FooterAppSavedItemsSection
        title="Pinned studio items"
        subtitle="Saved studio cards remain attached to this workspace."
        items={savedItems}
        emptyTitle="Nothing pinned yet"
        emptyDescription="Use the bookmark button on a studio card to keep it close."
        toCard={savedToCard}
        onToggleSaved={savedActions.toggleSaved}
        savedActionState={savedActions.actionState}
        selectedItemId={selectedSavedItemId}
      />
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
