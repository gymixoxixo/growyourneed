import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminSubstitution,
  AdminSubstitutionCreatePayload,
  AdminSubstitutionDeleteResponse,
  AdminSubstitutionDeleteResult,
  AdminSubstitutionFilters,
  AdminSubstitutionListResponse,
  AdminSubstitutionResponse,
  AdminSubstitutionStatus,
  AdminSubstitutionUpdatePayload,
} from "../../../shared/admin-substitutions";
import apiClient from "../../lib/api-client";

export type Substitution = AdminSubstitution;
export type SubstitutionStatus = AdminSubstitutionStatus;
export type CreateSubstitutionPayload = AdminSubstitutionCreatePayload;
export type UpdateSubstitutionPayload = AdminSubstitutionUpdatePayload;
export type DeleteSubstitutionResult = AdminSubstitutionDeleteResult;

const SUBSTITUTIONS_QUERY_KEY = ["substitutions"] as const;

function substitutionsKey(filters?: AdminSubstitutionFilters) {
  return [
    ...SUBSTITUTIONS_QUERY_KEY,
    {
      date: filters?.date ?? "",
      status: filters?.status ?? "",
      original_teacher_id: filters?.original_teacher_id ?? "",
      substitute_teacher_id: filters?.substitute_teacher_id ?? "",
    },
  ] as const;
}

function textParam(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function useSubstitutions(filters?: AdminSubstitutionFilters) {
  return useQuery<AdminSubstitution[], Error>({
    queryKey: substitutionsKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminSubstitutionListResponse>(
        "/substitutions",
        {
          params: {
            date: textParam(filters?.date),
            status: filters?.status,
            original_teacher_id: textParam(filters?.original_teacher_id),
            substitute_teacher_id: textParam(filters?.substitute_teacher_id),
          },
        },
      );
      return data.data;
    },
  });
}

export function useCreateSubstitution() {
  const queryClient = useQueryClient();
  return useMutation<AdminSubstitution, Error, AdminSubstitutionCreatePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminSubstitutionResponse>(
        "/substitutions",
        payload,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: SUBSTITUTIONS_QUERY_KEY }),
  });
}

export function useUpdateSubstitution() {
  const queryClient = useQueryClient();
  return useMutation<AdminSubstitution, Error, AdminSubstitutionUpdatePayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<AdminSubstitutionResponse>(
        `/substitutions/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: SUBSTITUTIONS_QUERY_KEY }),
  });
}

export function useDeleteSubstitution() {
  const queryClient = useQueryClient();
  return useMutation<AdminSubstitutionDeleteResult, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminSubstitutionDeleteResponse>(
        `/substitutions/${id}`,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: SUBSTITUTIONS_QUERY_KEY }),
  });
}
