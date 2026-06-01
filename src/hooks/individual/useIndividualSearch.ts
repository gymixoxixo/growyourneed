import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { SearchResultItem } from "../../types";
import { individualQueryKeys } from "../../types/individual";

export async function searchIndividualWorkspace(query: string) {
  const { data } = await apiClient.get("/search", {
    params: { q: query.trim() },
  });
  return (data.data ?? []) as SearchResultItem[];
}

export function useIndividualSearch(query: string) {
  const normalizedQuery = query.trim();

  return useQuery<SearchResultItem[]>({
    queryKey: individualQueryKeys.search(normalizedQuery),
    queryFn: async () => searchIndividualWorkspace(normalizedQuery),
    enabled: normalizedQuery.length >= 2,
  });
}
