import { useFooterAppQuery } from "../footer-apps/useFooterApps";

export type ReligionVisualTab = "prayer" | "quran" | "duas" | "lectures";

export function useIndividualReligionApp() {
  return useFooterAppQuery("individual", "religion");
}

export function useReligionCards(tab: ReligionVisualTab) {
  const query = useIndividualReligionApp();

  return {
    ...query,
    data:
      tab === "prayer"
        ? (query.data?.prayer ?? [])
        : tab === "quran"
          ? (query.data?.quran ?? [])
          : tab === "duas"
            ? (query.data?.duas ?? [])
            : (query.data?.lectures ?? []),
    featured: query.data?.featured ?? null,
    providerStatus: query.data?.provider_status ?? null,
    metrics: query.data?.metrics ?? [],
    savedItems: query.data?.saved_items ?? [],
  };
}

export function useReligionQibla() {
  const query = useIndividualReligionApp();

  return {
    ...query,
    data: query.data?.qibla ?? [],
    featured: query.data?.featured ?? null,
    providerStatus: query.data?.provider_status ?? null,
    metrics: query.data?.metrics ?? [],
    savedItems: query.data?.saved_items ?? [],
  };
}
