import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { HelpArticle } from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

export function useIndividualHelpArticles(filters?: {
  q?: string;
  category?: string;
}) {
  return useQuery<HelpArticle[]>({
    queryKey: individualQueryKeys.helpArticles(filters),
    queryFn: async () => {
      const { data } = await apiClient.get("/individual/help/articles", {
        params: {
          q: filters?.q || undefined,
          category: filters?.category || undefined,
        },
      });
      return data.data;
    },
  });
}
