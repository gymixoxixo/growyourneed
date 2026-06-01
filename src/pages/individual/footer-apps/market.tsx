import {
  LayoutDashboard,
  Percent,
  Receipt,
  ShoppingCart,
  Tags,
} from "lucide-react";
import { MarketAppIcon } from "../../../footer-apps/icons";
import {
  useFooterAppQuery,
  useRemoveFooterAppItem,
  useSaveFooterAppItem,
} from "../../../hooks/footer-apps/useFooterApps";
import type {
  FooterSavedItem,
  FooterVisualCard,
  MarketAppData,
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
  description: "Saved from your market workspace.",
  image_url: item.image_url,
  badge: "Saved",
  meta_primary: item.tab_id,
  meta_secondary: null,
  saved: true,
});

function MarketFooterAppView({ activeTab, runtime }: FooterAppViewProps) {
  const market = useFooterAppQuery<MarketAppData>(runtime.apiRole, "market");
  const saveItem = useSaveFooterAppItem(runtime.apiRole, "market");
  const removeItem = useRemoveFooterAppItem(runtime.apiRole, "market");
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

      {activeTab.id === "orders" || activeTab.id === "cart" ? null : (
        <FooterAppFeaturedCard
          title="Market spotlight"
          description="The lead product or collection for the current market lane."
          card={market.data?.featured ?? null}
          onToggleSaved={(card) => {
            void toggleSaved(card);
          }}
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
          onToggleSaved={(card) => {
            void toggleSaved(card);
          }}
        />
      )}

      <SectionCard>
        <SectionHeader
          title="Saved market items"
          subtitle="Pinned market cards remain attached to this workspace."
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
            title="No saved market items"
            description="Use the bookmark button on any market card to keep it here."
          />
        )}
      </SectionCard>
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
