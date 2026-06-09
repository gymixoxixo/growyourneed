import { useFooterAppQuery } from "../footer-apps/useFooterApps";

export type MediaCatalogKind = "movies" | "series" | "anime";

export function useIndividualMediaApp() {
  return useFooterAppQuery("individual", "media");
}

export function useMediaCatalog(kind: MediaCatalogKind) {
  const query = useIndividualMediaApp();

  return {
    ...query,
    data:
      kind === "movies"
        ? (query.data?.movies ?? [])
        : kind === "series"
          ? (query.data?.series ?? [])
          : (query.data?.anime ?? []),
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
