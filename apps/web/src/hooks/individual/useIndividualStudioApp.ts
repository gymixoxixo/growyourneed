import type { FooterVisualCard, StudioAppData } from "../../types/footer-apps";
import { useFooterAppQuery } from "../footer-apps/useFooterApps";

export type StudioMode = "canva" | "images" | "video" | "coder" | "office";

const studioProjectSelectors: Record<StudioMode, (data: StudioAppData) => FooterVisualCard[]> = {
  canva: (data) => data.canva,
  coder: (data) => data.coder,
  images: (data) => data.images,
  office: (data) => data.office,
  video: (data) => data.video,
};

function selectStudioProjects(data: StudioAppData | undefined, mode: StudioMode) {
  return data ? studioProjectSelectors[mode](data) : [];
}

export function useIndividualStudioApp() {
  return useFooterAppQuery("individual", "studio");
}

export function useStudioProjects(mode: StudioMode) {
  const query = useIndividualStudioApp();

  return {
    ...query,
    data: selectStudioProjects(query.data, mode),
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
