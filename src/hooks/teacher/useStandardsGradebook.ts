import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface Standard {
  id: string;
  code: string;
  title: string;
  description: string | null;
  subject: string | null;
  grade_level: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface StandardGrade {
  id: string;
  student_id: string;
  student_name: string;
  standard_id: string;
  standard_code: string;
  standard_title: string;
  course_id: string;
  mastery_level: "not-yet" | "developing" | "proficient" | "mastered";
  evidence: string | null;
  assessed_at: string;
}

interface CreateStandardPayload {
  code: string;
  title: string;
  description?: string;
  subject?: string;
  grade_level?: string;
}

interface SaveGradePayload {
  student_id: string;
  standard_id: string;
  course_id: string;
  mastery_level: string;
  evidence?: string;
}

export function useStandards() {
  return useQuery({
    queryKey: ["teacher-standards"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: Standard[];
      }>("/teacher/standards-gradebook/standards");
      return data.data ?? [];
    },
  });
}

export function useStandardGrades(courseId: string) {
  return useQuery({
    queryKey: ["teacher-standard-grades", courseId],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: StandardGrade[];
      }>(`/teacher/standards-gradebook/grades/${courseId}`);
      return data.data ?? [];
    },
    enabled: !!courseId,
  });
}

export function useCreateStandard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateStandardPayload) => {
      const { data } = await apiClient.post(
        "/teacher/standards-gradebook/standards",
        payload,
      );
      return data.data as Standard;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-standards"] }),
  });
}

export function useUpdateStandard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: Partial<CreateStandardPayload> & { id: string }) => {
      const { data } = await apiClient.put(
        `/teacher/standards-gradebook/standards/${id}`,
        payload,
      );
      return data.data as Standard;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-standards"] }),
  });
}

export function useDeleteStandard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/standards-gradebook/standards/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-standards"] }),
  });
}

export function useSaveStandardGrade() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: SaveGradePayload) => {
      const { data } = await apiClient.post(
        "/teacher/standards-gradebook/grades",
        payload,
      );
      return data.data;
    },
    onSuccess: (_data, vars) =>
      qc.invalidateQueries({
        queryKey: ["teacher-standard-grades", vars.course_id],
      }),
  });
}
