import { useFooterAppQuery } from "../footer-apps/useFooterApps";

export type SportVisualTab = "live" | "teams" | "highlights";

export function useIndividualSportApp() {
  return useFooterAppQuery("individual", "sport");
}

export function useSportCards(tab: SportVisualTab) {
  const query = useIndividualSportApp();

  return {
    ...query,
    data:
      tab === "live"
        ? (query.data?.live ?? [])
        : tab === "teams"
          ? (query.data?.teams ?? [])
          : (query.data?.highlights ?? []),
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
