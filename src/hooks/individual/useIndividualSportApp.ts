import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { IndividualSportAppData } from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

export type SportVisualTab = "live" | "teams" | "highlights";

export function useIndividualSportApp() {
  return useQuery<IndividualSportAppData>({
    queryKey: individualQueryKeys.footerApp("sport"),
    queryFn: async () => {
      const { data } = await apiClient.get("/individual/apps/sport");
      return data.data as IndividualSportAppData;
    },
  });
}

export function useSportCards(tab: SportVisualTab) {
  const query = useIndividualSportApp();

  return {
    ...query,
    data:
      tab === "live"
        ? query.data?.live ?? []
        : tab === "teams"
          ? query.data?.teams ?? []
          : query.data?.highlights ?? [],
    featured: query.data?.featured ?? null,
    providerStatus: query.data?.provider_status ?? null,
    metrics: query.data?.metrics ?? [],
    savedItems: query.data?.saved_items ?? [],
  };
}

export function useSportScores() {
  const query = useIndividualSportApp();

  return {
    ...query,
    data: query.data?.scores ?? [],
    featured: query.data?.featured ?? null,
    providerStatus: query.data?.provider_status ?? null,
    metrics: query.data?.metrics ?? [],
    savedItems: query.data?.saved_items ?? [],
  };
}

export function useSportFitness() {
  const query = useIndividualSportApp();

  return {
    ...query,
    data: query.data?.fitness ?? [],
    featured: query.data?.featured ?? null,
    providerStatus: query.data?.provider_status ?? null,
    metrics: query.data?.metrics ?? [],
    savedItems: query.data?.saved_items ?? [],
  };
}
