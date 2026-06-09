import { useFooterAppQuery } from "../footer-apps/useFooterApps";

export type MarketTab = "home" | "categories" | "deals";

export function useIndividualMarketApp() {
  return useFooterAppQuery("individual", "market");
}

export function useMarketCatalog(tab: MarketTab) {
  const query = useIndividualMarketApp();

  return {
    ...query,
    data:
      tab === "home"
        ? (query.data?.home ?? [])
        : tab === "categories"
          ? (query.data?.categories ?? [])
          : (query.data?.deals ?? []),
    featured: query.data?.featured ?? null,
    providerStatus: query.data?.provider_status ?? null,
    metrics: query.data?.metrics ?? [],
    savedItems: query.data?.saved_items ?? [],
  };
}

export function useMarketDeals() {
  return useMarketCatalog("deals");
}

export function useMarketOrders() {
  const query = useIndividualMarketApp();

  return {
    ...query,
    data: query.data?.orders ?? [],
    providerStatus: query.data?.provider_status ?? null,
    metrics: query.data?.metrics ?? [],
    savedItems: query.data?.saved_items ?? [],
  };
}

export function useMarketCart() {
  const query = useIndividualMarketApp();

  return {
    ...query,
    data: query.data?.cart ?? [],
    providerStatus: query.data?.provider_status ?? null,
    metrics: query.data?.metrics ?? [],
    savedItems: query.data?.saved_items ?? [],
  };
}
