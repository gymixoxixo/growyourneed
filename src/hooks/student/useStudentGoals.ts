import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface StudentGoal {
  id: string;
  student_id: string;
  title: string;
  description: string | null;
  target_date: string | null;
  progress: number;
  status: "active" | "completed" | "paused";
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface CreateGoalPayload {
  title: string;
  description?: string;
  target_date?: string;
}

interface UpdateGoalPayload {
  id: string;
  title?: string;
  description?: string;
  target_date?: string;
  progress?: number;
  status?: string;
}

export function useStudentGoals() {
  return useQuery<StudentGoal[]>({
    queryKey: ["student-goals"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: StudentGoal[];
      }>("/student/goals");
      return data.data ?? [];
    },
  });
}

export function useCreateStudentGoal() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, Error, CreateGoalPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/student/goals", payload);
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["student-goals"] }),
  });
}

export function useUpdateStudentGoal() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, UpdateGoalPayload>({
    mutationFn: async ({ id, ...payload }) => {
      await apiClient.put(`/student/goals/${id}`, payload);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["student-goals"] }),
  });
}

export function useDeleteStudentGoal() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`/student/goals/${id}`);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["student-goals"] }),
  });
}
