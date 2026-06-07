import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";
import type {
  IndividualFinanceTemplate,
  IndividualFinanceTemplateInput,
  IndividualFinanceTemplatePreview,
  IndividualFinanceTemplatePreviewRequest,
} from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";
import { invalidateIndividualFinanceTemplateCaches } from "./cache";

interface IndividualApiResponse<T> {
  status: "success";
  data: T;
}

export function useIndividualFinanceTemplates() {
  return useQuery<IndividualFinanceTemplate[]>({
    queryKey: individualQueryKeys.financeTemplates(),
    queryFn: async () => {
      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualFinanceTemplate[]>
      >("/individual/finance/templates");
      return data.data;
    },
  });
}

export function useIndividualFinanceTemplatePreview(
  payload: IndividualFinanceTemplatePreviewRequest,
) {
  return useQuery<IndividualFinanceTemplatePreview, ApiError>({
    queryKey: individualQueryKeys.financeTemplatePreview(payload),
    queryFn: async () => {
      const { data } = await apiClient.post<
        IndividualApiResponse<IndividualFinanceTemplatePreview>
      >("/individual/finance/templates/preview", payload);
      return data.data;
    },
    staleTime: 1000 * 15,
  });
}

export function useCreateIndividualFinanceTemplate() {
  const queryClient = useQueryClient();
  return useMutation<
    IndividualFinanceTemplate,
    ApiError,
    IndividualFinanceTemplateInput
  >({
    mutationFn: async (payload: IndividualFinanceTemplateInput) => {
      const { data } = await apiClient.post<
        IndividualApiResponse<IndividualFinanceTemplate>
      >(
        "/individual/finance/templates",
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      invalidateIndividualFinanceTemplateCaches(queryClient);
    },
  });
}

export function useUpdateIndividualFinanceTemplate() {
  const queryClient = useQueryClient();
  return useMutation<
    IndividualFinanceTemplate,
    ApiError,
    {
      id: string;
      payload: Partial<IndividualFinanceTemplateInput>;
    }
  >({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<IndividualFinanceTemplateInput>;
    }) => {
      const { data } = await apiClient.patch<
        IndividualApiResponse<IndividualFinanceTemplate>
      >(
        `/individual/finance/templates/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      invalidateIndividualFinanceTemplateCaches(queryClient);
    },
  });
}

export function useDeleteIndividualFinanceTemplate() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, string>({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/individual/finance/templates/${id}`);
    },
    onSuccess: () => {
      invalidateIndividualFinanceTemplateCaches(queryClient);
    },
  });
}
