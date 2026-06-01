import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { IndividualReligionAppData } from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

export type ReligionVisualTab = "prayer" | "quran" | "duas" | "lectures";

export function useIndividualReligionApp() {
  return useQuery<IndividualReligionAppData>({
    queryKey: individualQueryKeys.footerApp("religion"),
    queryFn: async () => {
      const { data } = await apiClient.get("/individual/apps/religion");
      return data.data as IndividualReligionAppData;
    },
  });
}

export function useReligionCards(tab: ReligionVisualTab) {
  const query = useIndividualReligionApp();

  return {
    ...query,
    data:
      tab === "prayer"
        ? query.data?.prayer ?? []
        : tab === "quran"
          ? query.data?.quran ?? []
          : tab === "duas"
            ? query.data?.duas ?? []
            : query.data?.lectures ?? [],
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
