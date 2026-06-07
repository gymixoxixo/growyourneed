import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminFeeStructure,
  AdminFeeStructureCreatePayload,
  AdminFeeStructureDeleteResponse,
  AdminFeeStructureFilters,
  AdminFeeStructureListResponse,
  AdminFeeStructureResponse,
  AdminFeeStructureUpdatePayload,
} from "../../../shared/admin-fee-structures";
import apiClient from "../../lib/api-client";

export type FeeStructure = AdminFeeStructure;
export type CreateFeeStructurePayload = AdminFeeStructureCreatePayload;
export type UpdateFeeStructurePayload = AdminFeeStructureUpdatePayload;

export const adminFeeStructureQueryKeys = {
  root: ["fee-structures"] as const,
  list: (filters?: AdminFeeStructureFilters) =>
    ["fee-structures", "list", filters ?? {}] as const,
  detail: (id: string) => ["fee-structures", "detail", id] as const,
};

export function useFeeStructures(filters?: AdminFeeStructureFilters) {
  return useQuery({
    queryKey: adminFeeStructureQueryKeys.list(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminFeeStructureListResponse>(
        "/fee-structures",
        { params: filters },
      );
      return data.data;
    },
  });
}

export function useCreateFeeStructure() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: AdminFeeStructureCreatePayload) => {
      const { data } = await apiClient.post<AdminFeeStructureResponse>(
        "/fee-structures",
        payload,
      );
      return data.data;
    },
    onSuccess: (feeStructure) => {
      qc.invalidateQueries({ queryKey: adminFeeStructureQueryKeys.root });
      qc.setQueryData(
        adminFeeStructureQueryKeys.detail(feeStructure.id),
        feeStructure,
      );
    },
  });
}

export function useUpdateFeeStructure() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: { id: string } & AdminFeeStructureUpdatePayload) => {
      const { data } = await apiClient.put<AdminFeeStructureResponse>(
        `/fee-structures/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: (feeStructure) => {
      qc.invalidateQueries({ queryKey: adminFeeStructureQueryKeys.root });
      qc.setQueryData(
        adminFeeStructureQueryKeys.detail(feeStructure.id),
        feeStructure,
      );
    },
  });
}

export function useDeleteFeeStructure() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<AdminFeeStructureDeleteResponse>(
        `/fee-structures/${id}`,
      );
      return data.data;
    },
    onSuccess: ({ id }) => {
      qc.invalidateQueries({ queryKey: adminFeeStructureQueryKeys.root });
      qc.removeQueries({ queryKey: adminFeeStructureQueryKeys.detail(id) });
    },
  });
}
