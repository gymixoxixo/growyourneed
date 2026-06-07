import {
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  individualQueryKeys,
  individualSearchQueryMaxLength,
  type IndividualSearchResultItem,
} from "../../types/individual";
import { invalidateIndividualSearchAnalyticsCaches } from "./cache";

interface IndividualSearchResponse {
  status: "success";
  data: IndividualSearchResultItem[];
}

export const normalizeIndividualSearchQuery = (query: string) =>
  query.trim().slice(0, individualSearchQueryMaxLength);

export async function searchIndividualWorkspace(
  query: string,
): Promise<IndividualSearchResultItem[]> {
  const normalizedQuery = normalizeIndividualSearchQuery(query);

  if (normalizedQuery.length < 2) {
    return [];
  }

  const { data } = await apiClient.get<IndividualSearchResponse>("/search", {
    params: { q: normalizedQuery },
  });

  return data.data;
}

export function useIndividualSearch(
  query: string,
): UseQueryResult<IndividualSearchResultItem[], Error> {
  const normalizedQuery = normalizeIndividualSearchQuery(query);
  const queryClient = useQueryClient();

  return useQuery<IndividualSearchResultItem[]>({
    queryKey: individualQueryKeys.search(normalizedQuery),
    queryFn: async () => {
      const results = await searchIndividualWorkspace(normalizedQuery);
      invalidateIndividualSearchAnalyticsCaches(queryClient);
      return results;
    },
    enabled: normalizedQuery.length >= 2,
    staleTime: 1000 * 30,
  });
}
