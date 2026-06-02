import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import apiClient from "../../lib/api-client";
import type { SearchResultItem } from "../../types";

interface ProviderSearchResponse {
  status: "success";
  data: SearchResultItem[];
}

const normalizeProviderSearchQuery = (query: string) => query.trim();

export const providerSearchQueryKey = (query: string) =>
  ["provider", "search", query] as const;

export async function searchProviderWorkspace(
  query: string,
): Promise<SearchResultItem[]> {
  const normalizedQuery = normalizeProviderSearchQuery(query);

  if (normalizedQuery.length < 2) {
    return [];
  }

  const { data } = await apiClient.get<ProviderSearchResponse>("/search", {
    params: { q: normalizedQuery },
  });

  return data.data;
}

export function useProviderSearch(
  query: string,
): UseQueryResult<SearchResultItem[], Error> {
  const normalizedQuery = normalizeProviderSearchQuery(query);

  return useQuery<SearchResultItem[]>({
    queryKey: providerSearchQueryKey(normalizedQuery),
    queryFn: () => searchProviderWorkspace(normalizedQuery),
    enabled: normalizedQuery.length >= 2,
    staleTime: 1000 * 30,
  });
}
