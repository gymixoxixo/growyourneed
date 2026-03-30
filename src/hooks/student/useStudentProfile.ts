import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface StudentUser {
  id: string;
  name: string;
  email: string;
  role: string;
  phone: string | null;
  avatar_url: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
  student_record: StudentRecord | null;
}

export interface StudentRecord {
  id: string;
  name: string;
  email: string;
  grade: string | null;
  status: string;
  parent_name: string | null;
  parent_email: string | null;
  parent_phone: string | null;
  date_of_birth: string | null;
  address: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface UpdateProfilePayload {
  name?: string;
  email?: string;
  phone?: string;
  avatar_url?: string;
}

export function useStudentProfile() {
  return useQuery<StudentUser>({
    queryKey: ["student-profile"],
    queryFn: async () => {
      const { data } = await apiClient.get("/student/profile");
      return data.data as StudentUser;
    },
  });
}

export function useUpdateStudentProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UpdateProfilePayload) => {
      const { data } = await apiClient.put("/student/profile", payload);
      return data.data as StudentUser;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["student-profile"] }),
  });
}
