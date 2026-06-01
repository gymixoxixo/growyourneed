import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { IndividualFoodAppData } from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

export type FoodTab = "restaurants" | "groceries" | "offers" | "favorites";

export function useIndividualFoodApp() {
  return useQuery<IndividualFoodAppData>({
    queryKey: individualQueryKeys.footerApp("food"),
    queryFn: async () => {
      const { data } = await apiClient.get("/individual/apps/food");
      return data.data as IndividualFoodAppData;
    },
  });
}

export function useFoodRestaurants(tab: FoodTab) {
  const query = useIndividualFoodApp();

  return {
    ...query,
    data:
      tab === "restaurants"
        ? query.data?.restaurants ?? []
        : tab === "groceries"
          ? query.data?.groceries ?? []
          : tab === "offers"
            ? query.data?.offers ?? []
            : query.data?.favorites ?? [],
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
  };
}
