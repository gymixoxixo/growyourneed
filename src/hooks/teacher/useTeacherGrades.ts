import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type {
  CreateGradePayload,
  Grade,
  UpdateGradePayload,
} from "../../types";

export interface GradeFilters {
  student_id?: string;
  course_id?: string;
  semester?: string;
}

export function useTeacherGrades(filters?: GradeFilters) {
  return useQuery<Grade[]>({
    queryKey: ["teacher-grades", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.student_id) params.set("student_id", filters.student_id);
      if (filters?.course_id) params.set("course_id", filters.course_id);
      if (filters?.semester) params.set("semester", filters.semester);
      const q = params.toString();
      const { data } = await apiClient.get(
        `/teacher/grades${q ? `?${q}` : ""}`,
      );
      return data.data as Grade[];
    },
  });
}

export function useTeacherGrade(id: string) {
  return useQuery<Grade>({
    queryKey: ["teacher-grades", id],
    queryFn: async () => {
      const { data } = await apiClient.get(`/teacher/grades/${id}`);
      return data.data as Grade;
    },
    enabled: !!id,
  });
}

export function useCreateTeacherGrade() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateGradePayload) => {
      const { data } = await apiClient.post("/teacher/grades", payload);
      return data.data as Grade;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-grades"] }),
  });
}

export function useUpdateTeacherGrade() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateGradePayload) => {
      const { data } = await apiClient.put(`/teacher/grades/${id}`, payload);
      return data.data as Grade;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-grades"] }),
  });
}

export function useDeleteTeacherGrade() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/grades/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-grades"] }),
  });
}

/** Bulk upsert: submit map of student_id → grade string for a course in one call. */
export function useBulkSubmitGrades() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      course_id,
      semester,
      entries,
    }: {
      course_id: string;
      semester?: string;
      entries: { student_id: string; grade: string; comments?: string }[];
    }) => {
      const results = await Promise.all(
        entries.map((e) =>
          apiClient
            .post("/teacher/grades", { course_id, semester, ...e })
            .then((r) => r.data.data as Grade),
        ),
      );
      return results;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-grades"] }),
  });
}

/** Convert numeric score 0-100 to letter grade. */
export function scoreToGrade(score: number): string {
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 60) return "D";
  return "F";
}
