import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type {
  Assignment,
  AssignmentStatus,
  CreateAssignmentPayload,
  UpdateAssignmentPayload,
} from "../../types";

export interface AssignmentFilters {
  course_id?: string;
  status?: AssignmentStatus;
  due_before?: string;
  due_after?: string;
}

export function useTeacherAssignments(filters?: AssignmentFilters) {
  return useQuery<Assignment[]>({
    queryKey: ["teacher-assignments", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.course_id) params.set("course_id", filters.course_id);
      if (filters?.status) params.set("status", filters.status);
      if (filters?.due_before) params.set("due_before", filters.due_before);
      if (filters?.due_after) params.set("due_after", filters.due_after);
      const q = params.toString();
      const { data } = await apiClient.get(
        `/teacher/assignments${q ? `?${q}` : ""}`,
      );
      return data.data as Assignment[];
    },
  });
}

export function useTeacherAssignment(id: string) {
  return useQuery<Assignment>({
    queryKey: ["teacher-assignments", id],
    queryFn: async () => {
      const { data } = await apiClient.get(`/teacher/assignments/${id}`);
      return data.data as Assignment;
    },
    enabled: !!id,
  });
}

export function useCreateTeacherAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateAssignmentPayload) => {
      const { data } = await apiClient.post("/teacher/assignments", payload);
      return data.data as Assignment;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["teacher-assignments"] }),
  });
}

export function useUpdateTeacherAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateAssignmentPayload) => {
      const { data } = await apiClient.put(
        `/teacher/assignments/${id}`,
        payload,
      );
      return data.data as Assignment;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["teacher-assignments"] }),
  });
}

export function useDeleteTeacherAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/assignments/${id}`);
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["teacher-assignments"] }),
  });
}

export function usePublishAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.put(
        `/teacher/assignments/${id}/publish`,
      );
      return data.data as Assignment;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["teacher-assignments"] }),
  });
}

export function useCloseAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.put(`/teacher/assignments/${id}/close`);
      return data.data as Assignment;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["teacher-assignments"] }),
  });
}
