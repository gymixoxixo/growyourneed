import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminGradeCreatePayload,
  AdminGradeDeleteResponse,
  AdminGradeFilters,
  AdminGradeListResponse,
  AdminGradeRecord,
  AdminGradeResponse,
  AdminGradeSummaryResponse,
  AdminGradeUpdatePayload,
  AdminStudentGradeSummary,
} from "../../../shared/admin-grades";
import apiClient from "../../lib/api-client";

export type Grade = AdminGradeRecord;
export type GradeFilters = AdminGradeFilters;
export type CreateGradePayload = AdminGradeCreatePayload;
export type UpdateGradePayload = AdminGradeUpdatePayload;

const adminGradeKeys = {
  all: ["grades"] as const,
  list: (filters?: GradeFilters) =>
    [...adminGradeKeys.all, "list", filters ?? {}] as const,
  summary: (filters?: Pick<GradeFilters, "course_id" | "semester">) =>
    [...adminGradeKeys.all, "summary", filters ?? {}] as const,
};

export function useGrades(filters?: GradeFilters) {
  return useQuery<Grade[]>({
    queryKey: adminGradeKeys.list(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminGradeListResponse>("/grades", {
        params: { limit: 100, ...filters },
      });
      return data.data;
    },
  });
}

export function useGradeSummary(
  filters?: Pick<GradeFilters, "course_id" | "semester">,
) {
  return useQuery<AdminStudentGradeSummary[]>({
    queryKey: adminGradeKeys.summary(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminGradeSummaryResponse>(
        "/grades/summary",
        { params: filters },
      );
      return data.data;
    },
  });
}

export function useCreateGrade() {
  const queryClient = useQueryClient();
  return useMutation<Grade, Error, CreateGradePayload>({
    mutationFn: async (grade) => {
      const { data } = await apiClient.post<AdminGradeResponse>(
        "/grades",
        grade,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminGradeKeys.all });
    },
  });
}

export function useUpdateGrade() {
  const queryClient = useQueryClient();
  return useMutation<Grade, Error, UpdateGradePayload>({
    mutationFn: async ({ id, ...grade }) => {
      const { data } = await apiClient.put<AdminGradeResponse>(
        `/grades/${id}`,
        grade,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminGradeKeys.all });
    },
  });
}

export function usePublishGrade() {
  const queryClient = useQueryClient();
  return useMutation<Grade, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.patch<AdminGradeResponse>(
        `/grades/${id}/publish`,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminGradeKeys.all });
    },
  });
}

export function useFinalizeGrade() {
  const queryClient = useQueryClient();
  return useMutation<Grade, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.patch<AdminGradeResponse>(
        `/grades/${id}/finalize`,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminGradeKeys.all });
    },
  });
}

export function useReopenGrade() {
  const queryClient = useQueryClient();
  return useMutation<Grade, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.patch<AdminGradeResponse>(
        `/grades/${id}/reopen`,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminGradeKeys.all });
    },
  });
}

export function useDeleteGrade() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, Error, string>({
    mutationFn: async (id) => {
      const { data } =
        await apiClient.delete<AdminGradeDeleteResponse>(`/grades/${id}`);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminGradeKeys.all });
    },
  });
}
