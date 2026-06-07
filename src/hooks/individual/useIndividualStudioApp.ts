import { useFooterAppQuery } from "../footer-apps/useFooterApps";

export type StudioMode = "canva" | "images" | "video" | "coder" | "office";

export function useIndividualStudioApp() {
  return useFooterAppQuery("individual", "studio");
}

export function useStudioProjects(mode: StudioMode) {
  const query = useIndividualStudioApp();

  return {
    ...query,
    data:
      mode === "canva"
        ? query.data?.canva ?? []
        : mode === "images"
          ? query.data?.images ?? []
          : mode === "video"
            ? query.data?.video ?? []
            : mode === "coder"
              ? query.data?.coder ?? []
              : query.data?.office ?? [],
    featured: query.data?.featured ?? null,
    providerStatus: query.data?.provider_status ?? null,
    metrics: query.data?.metrics ?? [],
    recentProjects: query.data?.recent_projects ?? [],
    savedItems: query.data?.saved_items ?? [],
  };
}

export function useStudioAssets(mode: StudioMode) {
  const query = useStudioProjects(mode);

  return {
    ...query,
    recentProjects: query.recentProjects ?? [],
    savedItems: query.savedItems ?? [],
  };
}
