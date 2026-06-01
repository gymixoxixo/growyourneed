import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type {
  IndividualFinanceClientListParams,
  IndividualFinanceClientListSummary,
  IndividualFinanceClient,
  IndividualFinanceClientDetail,
  IndividualFinanceClientInput,
} from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";
import type { PaginationMeta } from "../../types";

interface IndividualFinanceClientListResponse {
  data: IndividualFinanceClient[];
  pagination: PaginationMeta;
  summary: IndividualFinanceClientListSummary;
  spotlight: IndividualFinanceClient[];
}

interface IndividualFinanceClientDetailResponse {
  data?: IndividualFinanceClientDetail;
}

const emptyClientListResponse: IndividualFinanceClientListResponse = {
  data: [],
  pagination: {
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 0,
  },
  summary: {
    total_clients: 0,
    total_invoices: 0,
    total_billed: 0,
    outstanding_total: 0,
    attention_count: 0,
    uninvoiced_count: 0,
  },
  spotlight: [],
};

export function useIndividualClients(params?: IndividualFinanceClientListParams) {
  return useQuery<IndividualFinanceClientListResponse>({
    queryKey: individualQueryKeys.financeClients(params),
    queryFn: async () => {
      const response = await apiClient.get<{
        data?: IndividualFinanceClient[];
        pagination?: PaginationMeta;
        summary?: IndividualFinanceClientListSummary;
        spotlight?: IndividualFinanceClient[];
      }>("/individual/finance/clients", {
        params,
      });
      const payload = response.data;

      return {
        data: Array.isArray(payload?.data)
          ? payload.data
          : emptyClientListResponse.data,
        pagination: payload?.pagination ?? emptyClientListResponse.pagination,
        summary: payload?.summary ?? emptyClientListResponse.summary,
        spotlight: Array.isArray(payload?.spotlight)
          ? payload.spotlight
          : emptyClientListResponse.spotlight,
      };
    },
  });
}

export function useIndividualClient(id: string | undefined) {
  return useQuery<IndividualFinanceClientDetail>({
    queryKey: individualQueryKeys.financeClient(id ?? null),
    enabled: Boolean(id),
    queryFn: async () => {
      const response = await apiClient.get<IndividualFinanceClientDetailResponse>(
        `/individual/finance/clients/${id}`,
      );
      if (!response.data?.data) {
        throw new Error("Client detail response was empty.");
      }
      return response.data.data;
    },
  });
}

export function useCreateIndividualClient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: IndividualFinanceClientInput) => {
      const response = await apiClient.post<{ data: IndividualFinanceClient }>(
        "/individual/finance/clients",
        payload,
      );
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeClientsRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeReportsRoot(),
      });
    },
  });
}

export function useUpdateIndividualClient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<IndividualFinanceClientInput>;
    }) => {
      const response = await apiClient.patch<{
        data: IndividualFinanceClientDetail;
      }>(
        `/individual/finance/clients/${id}`,
        payload,
      );
      return response.data.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeClientsRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeClient(variables.id),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeReportsRoot(),
      });
    },
  });
}

export function useDeleteIndividualClient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/individual/finance/clients/${id}`);
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeClientsRoot(),
      });
      queryClient.removeQueries({
        queryKey: individualQueryKeys.financeClient(id),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeReportsRoot(),
      });
    },
  });
}
