import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type {
  IndividualMediaAppData,
} from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

export type MediaCatalogKind = "movies" | "series" | "anime";

export function useIndividualMediaApp() {
  return useQuery<IndividualMediaAppData>({
    queryKey: individualQueryKeys.footerApp("media"),
    queryFn: async () => {
      const { data } = await apiClient.get("/individual/apps/media");
      return data.data as IndividualMediaAppData;
    },
  });
}

export function useMediaCatalog(kind: MediaCatalogKind) {
  const query = useIndividualMediaApp();

  return {
    ...query,
    data:
      kind === "movies"
        ? query.data?.movies ?? []
        : kind === "series"
          ? query.data?.series ?? []
          : query.data?.anime ?? [],
    featured: query.data?.featured ?? null,
    continueWatching: query.data?.continue_watching ?? [],
    providerStatus: query.data?.provider_status ?? null,
    metrics: query.data?.metrics ?? [],
    savedItems: query.data?.saved_items ?? [],
  };
}

export function useMediaChannels() {
  const query = useIndividualMediaApp();

  return {
    ...query,
    data: query.data?.channels ?? [],
    providerStatus: query.data?.provider_status ?? null,
    metrics: query.data?.metrics ?? [],
    savedItems: query.data?.saved_items ?? [],
  };
}
