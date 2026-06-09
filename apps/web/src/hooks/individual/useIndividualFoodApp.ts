import { useFooterAppQuery } from "../footer-apps/useFooterApps";

export type FoodTab = "restaurants" | "groceries" | "offers" | "favorites";

export function useIndividualFoodApp() {
  return useFooterAppQuery("individual", "food");
}

export function useFoodRestaurants(tab: FoodTab) {
  const query = useIndividualFoodApp();

  return {
    ...query,
    data:
      tab === "restaurants"
        ? (query.data?.restaurants ?? [])
        : tab === "groceries"
          ? (query.data?.groceries ?? [])
          : tab === "offers"
            ? (query.data?.offers ?? [])
            : (query.data?.favorites ?? []),
    featured: query.data?.featured ?? null,
    providerStatus: query.data?.provider_status ?? null,
    metrics: query.data?.metrics ?? [],
    savedItems: query.data?.saved_items ?? [],
  };
}

export function useFoodOrders() {
  const query = useIndividualFoodApp();

  return {
    ...query,
    data: query.data?.orders ?? [],
    providerStatus: query.data?.provider_status ?? null,
    metrics: query.data?.metrics ?? [],
    savedItems: query.data?.saved_items ?? [],
  };
}
