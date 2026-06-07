import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminAvailableSubstitute,
  AdminAvailableSubstituteListResponse,
  AdminSubstituteAssignPayload,
  AdminSubstituteRequest,
  AdminSubstituteRequestCreatePayload,
  AdminSubstituteRequestFilters,
  AdminSubstituteRequestListResponse,
  AdminSubstituteRequestResponse,
  AdminSubstituteRequestStatus,
} from "../../../shared/admin-substitutes";
import apiClient from "../../lib/api-client";

export type SubstituteRequest = AdminSubstituteRequest;
export type AvailableSubstitute = AdminAvailableSubstitute;
export type SubstituteRequestStatus = AdminSubstituteRequestStatus;
export type CreateSubstituteRequestPayload =
  AdminSubstituteRequestCreatePayload;
export type AssignSubstitutePayload = AdminSubstituteAssignPayload;

const SUBSTITUTE_REQUESTS_QUERY_KEY = ["substitute-requests"] as const;
const AVAILABLE_SUBSTITUTES_QUERY_KEY = ["available-substitutes"] as const;

function substituteRequestsKey(filters?: AdminSubstituteRequestFilters) {
  return [
    ...SUBSTITUTE_REQUESTS_QUERY_KEY,
    {
      status: filters?.status ?? "",
      date: filters?.date ?? "",
    },
  ] as const;
}

function invalidateSubstitutes(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: SUBSTITUTE_REQUESTS_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: AVAILABLE_SUBSTITUTES_QUERY_KEY });
}

function textParam(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function useSubstituteRequests(filters?: AdminSubstituteRequestFilters) {
  return useQuery<AdminSubstituteRequest[], Error>({
    queryKey: substituteRequestsKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminSubstituteRequestListResponse>(
        "/admin/substitutes",
        {
          params: {
            status: filters?.status,
            date: textParam(filters?.date),
          },
        },
      );
      return data.data;
    },
  });
}

export function useAvailableSubstitutes(date: string) {
  return useQuery<AdminAvailableSubstitute[], Error>({
    queryKey: [...AVAILABLE_SUBSTITUTES_QUERY_KEY, date] as const,
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminAvailableSubstituteListResponse>(
          "/admin/substitutes/available",
          { params: { date: textParam(date) } },
        );
      return data.data;
    },
    enabled: !!date,
  });
}

export function useCreateSubstituteRequest() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminSubstituteRequest,
    Error,
    AdminSubstituteRequestCreatePayload
  >({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminSubstituteRequestResponse>(
        "/admin/substitutes",
        payload,
      );
      return data.data;
    },
    onSuccess: () => invalidateSubstitutes(queryClient),
  });
}

export function useAssignSubstitute() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminSubstituteRequest,
    Error,
    AdminSubstituteAssignPayload
  >({
    mutationFn: async ({ id, substitute_id }) => {
      const { data } = await apiClient.patch<AdminSubstituteRequestResponse>(
        `/admin/substitutes/${id}/assign`,
        { substitute_id },
      );
      return data.data;
    },
    onSuccess: () => invalidateSubstitutes(queryClient),
  });
}

export function useCancelSubstituteRequest() {
  const queryClient = useQueryClient();
  return useMutation<AdminSubstituteRequest, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.patch<AdminSubstituteRequestResponse>(
        `/admin/substitutes/${id}/cancel`,
        {},
      );
      return data.data;
    },
    onSuccess: () => invalidateSubstitutes(queryClient),
  });
}
