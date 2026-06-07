import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";
import type {
  IndividualFinanceImportCommitResult,
  IndividualFinanceImportMode,
  IndividualFinanceImportRun,
  IndividualFinanceImportPreview,
} from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";
import { invalidateIndividualFinanceImportCaches } from "./cache";

interface IndividualApiResponse<T> {
  status: "success";
  data: T;
}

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
      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualFinanceImportRun[]>
      >("/individual/finance/import/clients/history", {
        params: { limit },
      });
      if (!Array.isArray(data.data)) {
        throw new Error("Import history response was incomplete.");
      }
      return data.data;
    },
  });
}

export function usePreviewIndividualFinanceImport() {
  return useMutation<
    IndividualFinanceImportPreview,
    ApiError,
    FinanceImportPayload
  >({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<
        IndividualApiResponse<IndividualFinanceImportPreview>
      >(
        "/individual/finance/import/clients/preview",
        payload,
      );
      return data.data;
    },
  });
}

export function useCommitIndividualFinanceImport() {
  const queryClient = useQueryClient();
  return useMutation<
    IndividualFinanceImportCommitResult,
    ApiError,
    FinanceImportPayload
  >({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<
        IndividualApiResponse<IndividualFinanceImportCommitResult>
      >(
        "/individual/finance/import/clients/commit",
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      invalidateIndividualFinanceImportCaches(queryClient);
    },
  });
}
