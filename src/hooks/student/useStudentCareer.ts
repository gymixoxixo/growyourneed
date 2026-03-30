import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface CareerGoal {
  id: string;
  student_id: string;
  career_title: string;
  description: string | null;
  steps_json: string | null;
  target_year: number | null;
  status: "exploring" | "planning" | "active";
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface CreateCareerGoalPayload {
  career_title: string;
  description?: string;
  steps?: string[];
  target_year?: number;
  status?: string;
}

interface UpdateCareerGoalPayload {
  id: string;
  career_title?: string;
  description?: string;
  steps?: string[];
  target_year?: number;
  status?: string;
}

export function useCareerGoals() {
  return useQuery<CareerGoal[]>({
    queryKey: ["student-career-goals"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: CareerGoal[];
      }>("/student/career");
      return data.data ?? [];
    },
  });
}

export function useCreateCareerGoal() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, Error, CreateCareerGoalPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/student/career", payload);
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["student-career-goals"] }),
  });
}

export function useUpdateCareerGoal() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, UpdateCareerGoalPayload>({
    mutationFn: async ({ id, ...payload }) => {
      await apiClient.put(`/student/career/${id}`, payload);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["student-career-goals"] }),
  });
}

export function useDeleteCareerGoal() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`/student/career/${id}`);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["student-career-goals"] }),
  });
}
