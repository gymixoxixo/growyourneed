import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { IndividualStudioAppData } from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

export type StudioMode = "canva" | "images" | "video" | "coder" | "office";

export function useIndividualStudioApp() {
  return useQuery<IndividualStudioAppData>({
    queryKey: individualQueryKeys.footerApp("studio"),
    queryFn: async () => {
      const { data } = await apiClient.get("/individual/apps/studio");
      return data.data as IndividualStudioAppData;
    },
  });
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
  };
}

export function useStudioAssets(mode: StudioMode) {
  const query = useStudioProjects(mode);

  return {
    ...query,
    recentProjects: query.recentProjects ?? [],
  };
}
