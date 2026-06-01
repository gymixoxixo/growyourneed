import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { IndividualBookingAppData } from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

export type BookingTab = "stays" | "flights" | "cars";

export function useIndividualBookingApp() {
  return useQuery<IndividualBookingAppData>({
    queryKey: individualQueryKeys.footerApp("booking"),
    queryFn: async () => {
      const { data } = await apiClient.get("/individual/apps/booking");
      return data.data as IndividualBookingAppData;
    },
  });
}

export function useBookingTrips(tab: BookingTab) {
  const query = useIndividualBookingApp();

  return {
    ...query,
    data:
      tab === "stays"
        ? query.data?.stays ?? []
        : tab === "flights"
          ? query.data?.flights ?? []
          : query.data?.cars ?? [],
    featured: query.data?.featured ?? null,
    providerStatus: query.data?.provider_status ?? null,
    metrics: query.data?.metrics ?? [],
    savedItems: query.data?.saved_items ?? [],
  };
}

export function useBookingSaved() {
  const query = useIndividualBookingApp();

  return {
    ...query,
    data: query.data?.saved ?? [],
    trips: query.data?.trips ?? [],
    providerStatus: query.data?.provider_status ?? null,
    metrics: query.data?.metrics ?? [],
  };
}
