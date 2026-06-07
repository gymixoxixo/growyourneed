import {
  Gift,
  Heart,
  Receipt,
  ShoppingBasket,
  Store,
} from "lucide-react";
import { FoodAppIcon } from "../../../footer-apps/icons";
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
  description: "Saved from your food workspace.",
  image_url: item.image_url,
  badge: "Favorite",
  meta_primary: item.tab_id,
  meta_secondary: null,
  saved: true,
});

function FoodFooterAppView({
  activeTab,
  runtime,
  selectedSavedItemId,
}: FooterAppViewProps) {
  const food = useFooterAppQuery(runtime.apiRole, "food");
  const savedActions = useFooterSavedItemActions({
    role: runtime.apiRole,
    appId: "food",
    activeTabId: activeTab.id,
  });
  const providerStatus = food.data?.provider_status ?? null;
  const metrics = food.data?.metrics ?? [];
  const savedItems = food.data?.saved_items ?? [];

  const content =
    activeTab.id === "restaurants"
      ? food.data?.restaurants ?? []
      : activeTab.id === "groceries"
        ? food.data?.groceries ?? []
        : activeTab.id === "offers"
        ? food.data?.offers ?? []
        : food.data?.favorites ?? [];

  if (food.isLoading || food.isError) {
    return (
      <FooterAppQueryState
        isLoading={food.isLoading}
        isError={food.isError}
        onRetry={() => {
          void food.refetch();
        }}
        title="Food is unavailable"
        description="We couldn't load your food footer app right now."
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

      {activeTab.id === "orders" ? null : (
        <FooterAppFeaturedCard
          title="Food spotlight"
          description="The lead restaurant or grocery surface for the current lane."
          card={food.data?.featured ?? null}
          onToggleSaved={savedActions.toggleSaved}
          savedActionState={savedActions.actionState}
        />
      )}

      {activeTab.id === "orders" ? (
        <FooterAppStatusSection
          title="Orders"
          subtitle="Live delivery and order tracking rows from the connected food provider."
          items={food.data?.orders ?? []}
          emptyTitle="No orders yet"
          emptyDescription="Food delivery tracking appears here once a provider is connected."
        />
      ) : (
        <FooterAppVisualSection
          title={activeTab.label}
          subtitle={activeTab.description}
          items={content}
          emptyTitle={`No ${activeTab.label.toLowerCase()} available yet`}
          emptyDescription="Connect a food provider to load real restaurants, groceries, or offer cards."
          onToggleSaved={savedActions.toggleSaved}
          savedActionState={savedActions.actionState}
        />
      )}

      <FooterAppSavedItemsSection
        title="Saved food items"
        subtitle="Pinned restaurants and grocery cards remain attached to this workspace."
        items={savedItems}
        emptyTitle="No saved food items"
        emptyDescription="Use the bookmark button on a food card to keep it close."
        toCard={savedToCard}
        onToggleSaved={savedActions.toggleSaved}
        savedActionState={savedActions.actionState}
        selectedItemId={selectedSavedItemId}
      />
    </div>
  );
}

export const foodFooterAppConfig = (
  runtime: FooterAppRuntime,
): FooterAppConfig => {
  const baseRoute = `${runtime.routePrefix}/apps/food`;

  return {
    id: "food",
    icon: FoodAppIcon,
    eyebrow: "Food Service Layer",
    title: "Food",
    description:
      "A route-backed food surface for restaurants, groceries, offers, order tracking, and favorites.",
    tone: "rose",
    routeBase: baseRoute,
    settingsRoute: runtime.settingsRoute,
    runtime,
    tabs: [
      {
        id: "restaurants",
        label: "Restaurants",
        icon: Store,
        description:
          "Restaurant cards, cuisine signals, and discovery rails from the food provider.",
        route: `${baseRoute}/restaurants`,
      },
      {
        id: "groceries",
        label: "Groceries",
        icon: ShoppingBasket,
        description:
          "Grocery surfaces and quick-order collections from the connected provider.",
        route: `${baseRoute}/groceries`,
      },
      {
        id: "offers",
        label: "Offers",
        icon: Gift,
        description:
          "Discounts and food promotions sourced from the connected delivery provider.",
        route: `${baseRoute}/offers`,
      },
      {
        id: "orders",
        label: "Orders",
        icon: Receipt,
        description:
          "Order and delivery tracking rows from the connected food provider.",
        route: `${baseRoute}/orders`,
      },
      {
        id: "favorites",
        label: "Favorites",
        icon: Heart,
        description:
          "Saved restaurants and go-to grocery collections for the active workspace.",
        route: `${baseRoute}/favorites`,
      },
    ],
    Component: (props) => <FoodFooterAppView {...props} runtime={runtime} />,
  };
};
