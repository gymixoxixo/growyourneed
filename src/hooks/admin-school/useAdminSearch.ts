import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import apiClient from "../../lib/api-client";
import type { SearchResultItem } from "../../types";

interface AdminSearchResponse {
  status: "success";
  data: SearchResultItem[];
}

const normalizeAdminSearchQuery = (query: string) => query.trim();

export const adminSearchQueryKey = (query: string) =>
  ["admin-school", "search", query] as const;

export async function searchAdminWorkspace(
  query: string,
): Promise<SearchResultItem[]> {
  const normalizedQuery = normalizeAdminSearchQuery(query);

  if (normalizedQuery.length < 2) {
    return [];
  }

  const { data } = await apiClient.get<AdminSearchResponse>("/search", {
    params: { q: normalizedQuery },
  });

  return data.data;
}

export function useAdminSearch(
  query: string,
): UseQueryResult<SearchResultItem[], Error> {
  const normalizedQuery = normalizeAdminSearchQuery(query);

  return useQuery<SearchResultItem[]>({
    queryKey: adminSearchQueryKey(normalizedQuery),
    queryFn: () => searchAdminWorkspace(normalizedQuery),
    enabled: normalizedQuery.length >= 2,
    staleTime: 1000 * 30,
  });
}
