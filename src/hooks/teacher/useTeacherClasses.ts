import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { ClassRecord, CreateClassPayload } from "../../types";

/** All classes scoped to the logged-in teacher's school (filtered by teacher_id when provided by API). */
export function useTeacherClasses() {
  return useQuery<ClassRecord[]>({
    queryKey: ["teacher-classes"],
    queryFn: async () => {
      const { data } = await apiClient.get(`/teacher/classes`);
      return data.data as ClassRecord[];
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useTeacherClass(id: string) {
  return useQuery<ClassRecord>({
    queryKey: ["teacher-classes", id],
    queryFn: async () => {
      const { data } = await apiClient.get(`/teacher/classes/${id}`);
      return data.data as ClassRecord;
    },
    enabled: !!id,
  });
}

export interface CreateTeacherClassPayload extends CreateClassPayload {
  teacher_id?: string;
}

export function useCreateTeacherClass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateTeacherClassPayload) => {
      const { data } = await apiClient.post("/teacher/classes", payload);
      return data.data as ClassRecord;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-classes"] }),
  });
}

export function useUpdateTeacherClass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: { id: string } & Partial<CreateTeacherClassPayload>) => {
      const { data } = await apiClient.put(`/teacher/classes/${id}`, payload);
      return data.data as ClassRecord;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-classes"] }),
  });
}

export interface ClassStudent {
  id: string;
  name: string;
  email: string | null;
  grade: string | null;
  status: string;
  school_id: string;
  course_id: string;
  course_name: string | null;
}

/** Students enrolled in a specific class (via /teacher/classes/:id/students). */
export function useTeacherClassStudents(classId: string) {
  return useQuery<ClassStudent[]>({
    queryKey: ["teacher-class-students", classId],
    queryFn: async () => {
      const { data } = await apiClient.get(
        `/teacher/classes/${classId}/students`,
      );
      return data.data as ClassStudent[];
    },
    enabled: !!classId,
    staleTime: 5 * 60 * 1000,
  });
}

/** Extended ClassRecord that includes extra fields returned by the teacher classes API. */
export interface TeacherClassRow extends ClassRecord {
  course_code: string | null;
  course_description: string | null;
  teacher_id: string | null;
}
