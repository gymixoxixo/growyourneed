import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type {
  IndividualFinanceTemplate,
  IndividualFinanceTemplateInput,
} from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

export function useIndividualFinanceTemplates() {
  return useQuery<IndividualFinanceTemplate[]>({
    queryKey: individualQueryKeys.financeTemplates(),
    queryFn: async () => {
      const response = await apiClient.get<{ data?: IndividualFinanceTemplate[] }>(
        "/individual/finance/templates",
      );
      return Array.isArray(response.data?.data) ? response.data.data : [];
    },
  });
}

export function useCreateIndividualFinanceTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: IndividualFinanceTemplateInput) => {
      const { data } = await apiClient.post(
        "/individual/finance/templates",
        payload,
      );
      return data.data as IndividualFinanceTemplate;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeTemplates(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeReportsRoot(),
      });
    },
  });
}

export function useUpdateIndividualFinanceTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<IndividualFinanceTemplateInput>;
    }) => {
      const { data } = await apiClient.patch(
        `/individual/finance/templates/${id}`,
        payload,
      );
      return data.data as IndividualFinanceTemplate;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeTemplates(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeReportsRoot(),
      });
    },
  });
}

export function useDeleteIndividualFinanceTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/individual/finance/templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeTemplates(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeReportsRoot(),
      });
    },
  });
}
