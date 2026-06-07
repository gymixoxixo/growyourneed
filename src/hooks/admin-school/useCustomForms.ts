import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminCustomForm,
  AdminCustomFormCreatePayload,
  AdminCustomFormDeleteResponse,
  AdminCustomFormDetail,
  AdminCustomFormDetailResponse,
  AdminCustomFormField,
  AdminCustomFormFilters,
  AdminCustomFormListResponse,
  AdminCustomFormResponse,
  AdminCustomFormSubmitPayload,
  AdminCustomFormSubmitResponse,
  AdminCustomFormUpdatePayload,
  AdminCustomFormResponseRecord,
} from "../../../shared/admin-custom-forms";
import apiClient from "../../lib/api-client";

export type CustomForm = AdminCustomForm;
export type CustomFormDetail = AdminCustomFormDetail;
export type CustomFormField = AdminCustomFormField;
export type FormResponse = AdminCustomFormResponseRecord;
export type CreateCustomFormPayload = AdminCustomFormCreatePayload;
export type UpdateCustomFormPayload = AdminCustomFormUpdatePayload;
export type SubmitFormResponsePayload = AdminCustomFormSubmitPayload;

export const customFormsQueryKeys = {
  root: ["custom-forms"] as const,
  list: (filters?: AdminCustomFormFilters) =>
    [
      "custom-forms",
      "list",
      {
        form_type: filters?.form_type ?? "",
        is_active:
          filters?.is_active === undefined ? "" : String(filters.is_active),
      },
    ] as const,
  detail: (id: string) => ["custom-forms", "detail", id] as const,
};

function customFormParams(filters?: AdminCustomFormFilters) {
  return {
    form_type: filters?.form_type || undefined,
    is_active: filters?.is_active,
  };
}

export function useCustomForms(filters?: AdminCustomFormFilters) {
  return useQuery<AdminCustomForm[]>({
    queryKey: customFormsQueryKeys.list(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminCustomFormListResponse>(
        "/custom-forms",
        { params: customFormParams(filters) },
      );
      return data.data;
    },
  });
}

export function useCustomForm(id: string) {
  return useQuery<AdminCustomFormDetail>({
    queryKey: customFormsQueryKeys.detail(id),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminCustomFormDetailResponse>(
        `/custom-forms/${id}`,
      );
      return data.data;
    },
    enabled: id.length > 0,
  });
}

export function useCreateCustomForm() {
  const queryClient = useQueryClient();
  return useMutation<AdminCustomForm, Error, AdminCustomFormCreatePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminCustomFormResponse>(
        "/custom-forms",
        payload,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: customFormsQueryKeys.root }),
  });
}

export function useUpdateCustomForm() {
  const queryClient = useQueryClient();
  return useMutation<AdminCustomForm, Error, AdminCustomFormUpdatePayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<AdminCustomFormResponse>(
        `/custom-forms/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: customFormsQueryKeys.root });
      queryClient.invalidateQueries({
        queryKey: customFormsQueryKeys.detail(variables.id),
      });
    },
  });
}

export function useDeleteCustomForm() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminCustomFormDeleteResponse>(
        `/custom-forms/${id}`,
      );
      return data.data.id;
    },
    onSuccess: (_deletedId, formId) => {
      queryClient.invalidateQueries({ queryKey: customFormsQueryKeys.root });
      queryClient.removeQueries({
        queryKey: customFormsQueryKeys.detail(formId),
      });
    },
  });
}

export function useSubmitFormResponse() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, AdminCustomFormSubmitPayload>({
    mutationFn: async ({ formId, ...payload }) => {
      const { data } = await apiClient.post<AdminCustomFormSubmitResponse>(
        `/custom-forms/${formId}/respond`,
        payload,
      );
      return data.data.id;
    },
    onSuccess: (_responseId, variables) => {
      queryClient.invalidateQueries({ queryKey: customFormsQueryKeys.root });
      queryClient.invalidateQueries({
        queryKey: customFormsQueryKeys.detail(variables.formId),
      });
    },
  });
}
