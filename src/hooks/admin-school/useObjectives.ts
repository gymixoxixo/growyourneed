import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminObjective,
  AdminObjectiveCreatePayload,
  AdminObjectiveDeleteResponse,
  AdminObjectiveFilters,
  AdminObjectiveListResponse,
  AdminObjectiveResponse,
  AdminObjectiveUpdatePayload,
} from "../../../shared/admin-strategic-goals";
import apiClient from "../../lib/api-client";

const OBJECTIVES_QUERY_KEY = ["objectives"] as const;

export type Objective = AdminObjective;
export type CreateObjectivePayload = AdminObjectiveCreatePayload;
export type UpdateObjectivePayload = AdminObjectiveUpdatePayload;

function objectivesQueryKey(filters?: AdminObjectiveFilters) {
  return [
    ...OBJECTIVES_QUERY_KEY,
    {
      status: filters?.status ?? "",
    },
  ] as const;
}

function enumParam<T extends string>(value?: T) {
  return value;
}

export function useObjectives(filters?: AdminObjectiveFilters) {
  return useQuery<AdminObjective[]>({
    queryKey: objectivesQueryKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminObjectiveListResponse>(
        "/objectives",
        {
          params: {
            status: enumParam(filters?.status),
          },
        },
      );
      return data.data;
    },
  });
}

export function useCreateObjective() {
  const queryClient = useQueryClient();
  return useMutation<AdminObjective, Error, AdminObjectiveCreatePayload>({
    mutationFn: async (objective) => {
      const { data } = await apiClient.post<AdminObjectiveResponse>(
        "/objectives",
        objective,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: OBJECTIVES_QUERY_KEY });
    },
  });
}

export function useUpdateObjective() {
  const queryClient = useQueryClient();
  return useMutation<AdminObjective, Error, AdminObjectiveUpdatePayload>({
    mutationFn: async ({ id, ...objective }) => {
      const { data } = await apiClient.put<AdminObjectiveResponse>(
        `/objectives/${id}`,
        objective,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: OBJECTIVES_QUERY_KEY });
    },
  });
}

export function useDeleteObjective() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminObjectiveDeleteResponse>(
        `/objectives/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: OBJECTIVES_QUERY_KEY });
    },
  });
}
