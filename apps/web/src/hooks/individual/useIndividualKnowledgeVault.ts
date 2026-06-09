import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { IndividualKnowledgeVaultData } from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

interface IndividualApiResponse<T> {
  status: "success";
  data: T;
}

export function useIndividualKnowledgeVault(enabled = true) {
  return useQuery<IndividualKnowledgeVaultData>({
    queryKey: individualQueryKeys.knowledgeVault(),
    queryFn: async () => {
      const { data } = await apiClient.get<IndividualApiResponse<IndividualKnowledgeVaultData>>(
        "/individual/knowledge-vault",
      );
      return data.data;
    },
    enabled,
    staleTime: 30_000,
  });
}
