import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { ApiError, PaginationMeta } from "../../types";
import type {
  IndividualFinanceClientListParams,
  IndividualFinanceClientListSummary,
  IndividualFinanceClient,
  IndividualFinanceClientDetail,
  IndividualFinanceClientInput,
} from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";
import { invalidateIndividualFinanceSignalCaches } from "./cache";

interface IndividualFinanceClientListResponse {
  status: "success";
  data: IndividualFinanceClient[];
  pagination: PaginationMeta;
  summary: IndividualFinanceClientListSummary;
  spotlight: IndividualFinanceClient[];
}

interface IndividualApiResponse<T> {
  status: "success";
  data: T;
}

export function useIndividualClients(params?: IndividualFinanceClientListParams) {
  return useQuery<IndividualFinanceClientListResponse>({
    queryKey: individualQueryKeys.financeClients(params),
    queryFn: async () => {
      const { data } = await apiClient.get<IndividualFinanceClientListResponse>(
        "/individual/finance/clients",
        {
          params,
        },
      );

      if (!Array.isArray(data.data) || !Array.isArray(data.spotlight)) {
        throw new Error("Client list response was incomplete.");
      }

      return data;
    },
  });
}

export function useIndividualClient(id: string | undefined) {
  return useQuery<IndividualFinanceClientDetail>({
    queryKey: individualQueryKeys.financeClient(id ?? null),
    enabled: Boolean(id),
    queryFn: async () => {
      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualFinanceClientDetail>
      >(
        `/individual/finance/clients/${id}`,
      );
      if (!data.data) {
        throw new Error("Client detail response was empty.");
      }
      return data.data;
    },
  });
}

export function useCreateIndividualClient() {
  const queryClient = useQueryClient();
  return useMutation<
    IndividualFinanceClient,
    ApiError,
    IndividualFinanceClientInput
  >({
    mutationFn: async (payload: IndividualFinanceClientInput) => {
      const { data } = await apiClient.post<
        IndividualApiResponse<IndividualFinanceClient>
      >(
        "/individual/finance/clients",
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      invalidateIndividualFinanceSignalCaches(queryClient);
    },
  });
}

export function useUpdateIndividualClient() {
  const queryClient = useQueryClient();
  return useMutation<
    IndividualFinanceClientDetail,
    ApiError,
    {
      id: string;
      payload: Partial<IndividualFinanceClientInput>;
    }
  >({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<IndividualFinanceClientInput>;
    }) => {
      const { data } = await apiClient.patch<
        IndividualApiResponse<IndividualFinanceClientDetail>
      >(
        `/individual/finance/clients/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: (_data, variables) => {
      invalidateIndividualFinanceSignalCaches(queryClient);
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeClient(variables.id),
      });
    },
  });
}

export function useDeleteIndividualClient() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, string>({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/individual/finance/clients/${id}`);
    },
    onSuccess: (_data, id) => {
      invalidateIndividualFinanceSignalCaches(queryClient);
      queryClient.removeQueries({
        queryKey: individualQueryKeys.financeClient(id),
      });
    },
  });
}
