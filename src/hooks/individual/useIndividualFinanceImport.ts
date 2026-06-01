import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type {
  IndividualFinanceImportCommitResult,
  IndividualFinanceImportMode,
  IndividualFinanceImportRun,
  IndividualFinanceImportPreview,
} from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

interface FinanceImportPayload {
  csv: string;
  delimiter?: string;
  mode?: IndividualFinanceImportMode;
  source_name?: string | null;
}

export function useIndividualFinanceImportHistory(limit = 12) {
  return useQuery<IndividualFinanceImportRun[]>({
    queryKey: [...individualQueryKeys.financeImportHistory(), limit] as const,
    queryFn: async () => {
      const response = await apiClient.get<{ data?: IndividualFinanceImportRun[] }>(
        "/individual/finance/import/clients/history",
        {
          params: { limit },
        },
      );
      return Array.isArray(response.data?.data) ? response.data.data : [];
    },
  });
}

export function usePreviewIndividualFinanceImport() {
  return useMutation({
    mutationFn: async (payload: FinanceImportPayload) => {
      const { data } = await apiClient.post(
        "/individual/finance/import/clients/preview",
        payload,
      );
      return data.data as IndividualFinanceImportPreview;
    },
  });
}

export function useCommitIndividualFinanceImport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: FinanceImportPayload) => {
      const { data } = await apiClient.post(
        "/individual/finance/import/clients/commit",
        payload,
      );
      return data.data as IndividualFinanceImportCommitResult;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeClientsRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeReportsRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeImportHistory(),
      });
    },
  });
}
