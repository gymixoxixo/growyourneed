import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminAssignmentCreatePayload,
  AdminAssignmentDeleteResponse,
  AdminAssignmentFilters,
  AdminAssignmentListResponse,
  AdminAssignmentRecord,
  AdminAssignmentResponse,
  AdminAssignmentUpdatePayload,
} from "../../../shared/admin-assignments";
import apiClient from "../../lib/api-client";

export type Assignment = AdminAssignmentRecord;
export type AssignmentFilters = AdminAssignmentFilters;
export type CreateAssignmentPayload = AdminAssignmentCreatePayload;
export type UpdateAssignmentPayload = AdminAssignmentUpdatePayload;

const adminAssignmentKeys = {
  all: ["assignments"] as const,
  list: (filters?: AssignmentFilters) =>
    [...adminAssignmentKeys.all, "list", filters ?? {}] as const,
};

export function useAssignments(filters?: AssignmentFilters) {
  return useQuery<Assignment[]>({
    queryKey: adminAssignmentKeys.list(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminAssignmentListResponse>(
        "/assignments",
        { params: filters },
      );
      return data.data;
    },
  });
}

export function useCreateAssignment() {
  const queryClient = useQueryClient();
  return useMutation<Assignment, Error, CreateAssignmentPayload>({
    mutationFn: async (assignment) => {
      const { data } = await apiClient.post<AdminAssignmentResponse>(
        "/assignments",
        assignment,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminAssignmentKeys.all });
    },
  });
}

export function useUpdateAssignment() {
  const queryClient = useQueryClient();
  return useMutation<Assignment, Error, UpdateAssignmentPayload>({
    mutationFn: async ({ id, ...assignment }) => {
      const { data } = await apiClient.put<AdminAssignmentResponse>(
        `/assignments/${id}`,
        assignment,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminAssignmentKeys.all });
    },
  });
}

export function useDeleteAssignment() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, Error, string>({
    mutationFn: async (id) => {
      const { data } =
        await apiClient.delete<AdminAssignmentDeleteResponse>(
          `/assignments/${id}`,
        );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminAssignmentKeys.all });
    },
  });
}
