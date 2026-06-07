import {
  LayoutDashboard,
  Percent,
  Receipt,
  ShoppingCart,
  Tags,
} from "lucide-react";
import { MarketAppIcon } from "../../../footer-apps/icons";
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
  description: "Saved from your market workspace.",
  image_url: item.image_url,
  badge: "Saved",
  meta_primary: item.tab_id,
  meta_secondary: null,
  saved: true,
});

function MarketFooterAppView({
  activeTab,
  runtime,
  selectedSavedItemId,
}: FooterAppViewProps) {
  const market = useFooterAppQuery(runtime.apiRole, "market");
  const savedActions = useFooterSavedItemActions({
    role: runtime.apiRole,
    appId: "market",
    activeTabId: activeTab.id,
  });
  const providerStatus = market.data?.provider_status ?? null;
  const metrics = market.data?.metrics ?? [];
  const savedItems = market.data?.saved_items ?? [];

  const content =
    activeTab.id === "home"
      ? market.data?.home ?? []
      : activeTab.id === "categories"
        ? market.data?.categories ?? []
        : activeTab.id === "deals"
          ? market.data?.deals ?? []
          : [];

  if (market.isLoading || market.isError) {
    return (
      <FooterAppQueryState
        isLoading={market.isLoading}
        isError={market.isError}
        onRetry={() => {
          void market.refetch();
        }}
        title="Market is unavailable"
        description="We couldn't load your market footer app right now."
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

      {activeTab.id === "orders" || activeTab.id === "cart" ? null : (
        <FooterAppFeaturedCard
          title="Market spotlight"
          description="The lead product or collection for the current market lane."
          card={market.data?.featured ?? null}
          onToggleSaved={savedActions.toggleSaved}
          savedActionState={savedActions.actionState}
        />
      )}

      {activeTab.id === "orders" ? (
        <FooterAppStatusSection
          title="Orders"
          subtitle="Order lifecycle rows supplied by the connected commerce provider."
          items={market.data?.orders ?? []}
          emptyTitle="No market orders yet"
          emptyDescription="Order history appears here once a market provider is connected."
        />
      ) : activeTab.id === "cart" ? (
        <FooterAppStatusSection
          title="Cart"
          subtitle="Items currently staged for checkout in the connected market provider."
          items={market.data?.cart ?? []}
          emptyTitle="Your cart is empty"
          emptyDescription="Cart items will appear here when the provider returns live commerce data."
        />
      ) : (
        <FooterAppVisualSection
          title={activeTab.label}
          subtitle={activeTab.description}
          items={content}
          emptyTitle={`No ${activeTab.label.toLowerCase()} available yet`}
          emptyDescription="Connect a market provider to load real commerce content."
          onToggleSaved={savedActions.toggleSaved}
          savedActionState={savedActions.actionState}
        />
      )}

      <FooterAppSavedItemsSection
        title="Saved market items"
        subtitle="Pinned market cards remain attached to this workspace."
        items={savedItems}
        emptyTitle="No saved market items"
        emptyDescription="Use the bookmark button on a market card to keep it here."
        toCard={savedToCard}
        onToggleSaved={savedActions.toggleSaved}
        savedActionState={savedActions.actionState}
        selectedItemId={selectedSavedItemId}
      />
    </div>
  );
}

export const marketFooterAppConfig = (
  runtime: FooterAppRuntime,
): FooterAppConfig => {
  const baseRoute = `${runtime.routePrefix}/apps/market`;

  return {
    id: "market",
    icon: MarketAppIcon,
    eyebrow: "Market Surface",
    title: "Market",
    description:
      "A route-backed shopping surface for catalog browsing, orders, deals, and cart operations.",
    tone: "amber",
    routeBase: baseRoute,
    settingsRoute: runtime.settingsRoute,
    runtime,
    tabs: [
      {
        id: "home",
        label: "Home",
        icon: LayoutDashboard,
        description:
          "Lead collections and featured products from the market provider.",
        route: `${baseRoute}/home`,
      },
      {
        id: "categories",
        label: "Categories",
        icon: Tags,
        description:
          "Category rails and product discovery grouped by the connected provider.",
        route: `${baseRoute}/categories`,
      },
      {
        id: "orders",
        label: "Orders",
        icon: Receipt,
        description:
          "Order history and delivery state pulled from the market provider.",
        route: `${baseRoute}/orders`,
      },
      {
        id: "deals",
        label: "Deals",
        icon: Percent,
        description:
          "Discounts and promotional cards surfaced by the connected provider.",
        route: `${baseRoute}/deals`,
      },
      {
        id: "cart",
        label: "Cart",
        icon: ShoppingCart,
        description:
          "Cart items and checkout staging from the connected commerce provider.",
        route: `${baseRoute}/cart`,
      },
    ],
    Component: (props) => <MarketFooterAppView {...props} runtime={runtime} />,
  };
};
