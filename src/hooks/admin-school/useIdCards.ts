import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminIdCardBatchGeneratePayload,
  AdminIdCardBatchResponse,
  AdminIdCardCreatePayload,
  AdminIdCardDeleteResponse,
  AdminIdCardFilters,
  AdminIdCardListResponse,
  AdminIdCardResponse,
  AdminIdCardUpdatePayload,
  AdminStudentIdCard,
} from "../../../shared/admin-id-cards";
import apiClient from "../../lib/api-client";

export type StudentIdCard = AdminStudentIdCard;
export type CreateIdCardPayload = AdminIdCardCreatePayload;
export type UpdateIdCardPayload = AdminIdCardUpdatePayload;
export type BatchGenerateIdCardsPayload = AdminIdCardBatchGeneratePayload;
export type IdCardFilters = AdminIdCardFilters;

export const adminIdCardQueryKeys = {
  all: ["id-cards"] as const,
  list: (filters?: AdminIdCardFilters) =>
    [
      "id-cards",
      {
        status: filters?.status ?? "",
        class_name: filters?.class_name ?? "",
        search: filters?.search ?? "",
      },
    ] as const,
};

function idCardParams(filters?: AdminIdCardFilters) {
  const params: AdminIdCardFilters = {};
  if (filters?.status) params.status = filters.status;
  if (filters?.class_name) params.class_name = filters.class_name;
  if (filters?.search) params.search = filters.search;
  return params;
}

function invalidateIdCards(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: adminIdCardQueryKeys.all });
}

export function useIdCards(filters?: AdminIdCardFilters) {
  return useQuery<AdminStudentIdCard[]>({
    queryKey: adminIdCardQueryKeys.list(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminIdCardListResponse>(
        "/id-cards",
        { params: idCardParams(filters) },
      );
      return data.data;
    },
  });
}

export function useCreateIdCard() {
  const queryClient = useQueryClient();
  return useMutation<AdminStudentIdCard, Error, AdminIdCardCreatePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminIdCardResponse>(
        "/id-cards",
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateIdCards(queryClient),
  });
}

export function useUpdateIdCard() {
  const queryClient = useQueryClient();
  return useMutation<AdminStudentIdCard, Error, AdminIdCardUpdatePayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<AdminIdCardResponse>(
        `/id-cards/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateIdCards(queryClient),
  });
}

export function useDeleteIdCard() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminIdCardDeleteResponse>(
        `/id-cards/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => invalidateIdCards(queryClient),
  });
}

export function useBatchGenerateIdCards() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminStudentIdCard[],
    Error,
    AdminIdCardBatchGeneratePayload | undefined
  >({
    mutationFn: async (payload = {}) => {
      const { data } = await apiClient.post<AdminIdCardBatchResponse>(
        "/id-cards/batch",
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateIdCards(queryClient),
  });
}
