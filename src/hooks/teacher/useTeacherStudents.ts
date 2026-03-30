import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { Student } from "../../types";

export interface TeacherStudentFilters {
  class_id?: string;
  status?: "active" | "inactive" | "graduated";
  search?: string;
}

/** Students visible to the teacher (all school students, optionally filtered by class). */
export function useTeacherStudents(filters?: TeacherStudentFilters) {
  return useQuery<Student[]>({
    queryKey: ["teacher-students", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.class_id) params.set("class_id", filters.class_id);
      if (filters?.status) params.set("status", filters.status);
      if (filters?.search) params.set("search", filters.search);
      const q = params.toString();
      const { data } = await apiClient.get(
        `/teacher/students${q ? `?${q}` : ""}`,
      );
      return data.data as Student[];
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useTeacherStudent(id: string) {
  return useQuery<Student>({
    queryKey: ["teacher-students", id],
    queryFn: async () => {
      const { data } = await apiClient.get(`/teacher/students/${id}`);
      return data.data as Student;
    },
    enabled: !!id,
  });
}

/** Mark a student for parent contact (POST a message on their behalf). */
export function useContactStudentParent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      student_id,
      message,
    }: {
      student_id: string;
      message: string;
    }) => {
      const { data } = await apiClient.post("/teacher/messages", {
        receiver_id: student_id,
        content: message,
        subject: "Teacher Note",
      });
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-messages"] }),
  });
}
