import {
  Gift,
  Heart,
  Receipt,
  ShoppingBasket,
  Store,
} from "lucide-react";
import { FoodAppIcon } from "../../../footer-apps/icons";
import {
  useFooterAppQuery,
  useRemoveFooterAppItem,
  useSaveFooterAppItem,
} from "../../../hooks/footer-apps/useFooterApps";
import type {
  FooterSavedItem,
  FooterVisualCard,
  FoodAppData,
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
  description: "Saved from your food workspace.",
  image_url: item.image_url,
  badge: "Favorite",
  meta_primary: item.tab_id,
  meta_secondary: null,
  saved: true,
});

function FoodFooterAppView({ activeTab, runtime }: FooterAppViewProps) {
  const food = useFooterAppQuery<FoodAppData>(runtime.apiRole, "food");
  const saveItem = useSaveFooterAppItem(runtime.apiRole, "food");
  const removeItem = useRemoveFooterAppItem(runtime.apiRole, "food");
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

      {activeTab.id === "orders" ? null : (
        <FooterAppFeaturedCard
          title="Food spotlight"
          description="The lead restaurant or grocery surface for the current lane."
          card={food.data?.featured ?? null}
          onToggleSaved={(card) => {
            void toggleSaved(card);
          }}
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
          onToggleSaved={(card) => {
            void toggleSaved(card);
          }}
        />
      )}

      <SectionCard>
        <SectionHeader
          title="Saved food items"
          subtitle="Pinned restaurants and grocery cards remain attached to this workspace."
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
            title="No saved food items"
            description="Use the bookmark button on any food card to keep it close."
          />
        )}
      </SectionCard>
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
