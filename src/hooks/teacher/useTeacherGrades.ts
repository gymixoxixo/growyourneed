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
  publish_status?: "draft" | "published" | "finalized";
}

export function useTeacherGrades(filters?: GradeFilters) {
  return useQuery<Grade[]>({
    queryKey: ["teacher-grades", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.student_id) params.set("student_id", filters.student_id);
      if (filters?.course_id) params.set("course_id", filters.course_id);
      if (filters?.semester) params.set("semester", filters.semester);
      if (filters?.publish_status) {
        params.set("publish_status", filters.publish_status);
      }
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
function useTeacherGradeStatusMutation(
  action: "publish" | "finalize" | "reopen",
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.patch(`/teacher/grades/${id}/${action}`);
      return data.data as Grade;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-grades"] }),
  });
}

export function usePublishTeacherGrade() {
  return useTeacherGradeStatusMutation("publish");
}

export function useFinalizeTeacherGrade() {
  return useTeacherGradeStatusMutation("finalize");
}

export function useReopenTeacherGrade() {
  return useTeacherGradeStatusMutation("reopen");
}

export function useBulkSubmitGrades() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      course_id,
      semester,
      publish_status,
      entries,
    }: {
      course_id: string;
      semester?: string;
      publish_status?: "draft" | "published";
      entries: {
        student_id: string;
        grade: string;
        score?: number;
        grade_category_id?: string;
        weight?: number;
        comments?: string;
      }[];
    }) => {
      const results = await Promise.all(
        entries.map((e) =>
          apiClient
            .post("/teacher/grades", {
              course_id,
              semester,
              publish_status,
              ...e,
            })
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
