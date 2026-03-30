import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface PortfolioItem {
  id: string;
  student_id: string;
  title: string;
  description: string | null;
  category: "essay" | "project" | "artwork" | "certificate" | "other";
  file_url: string | null;
  achievement_date: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface AddPortfolioItemPayload {
  title: string;
  description?: string;
  category: string;
  file_url?: string;
  achievement_date?: string;
}

export function usePortfolioItems() {
  return useQuery<PortfolioItem[]>({
    queryKey: ["student-portfolio"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: PortfolioItem[];
      }>("/student/portfolio");
      return data.data ?? [];
    },
  });
}

export function useAddPortfolioItem() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, Error, AddPortfolioItemPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/student/portfolio", payload);
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["student-portfolio"] }),
  });
}

export function useDeletePortfolioItem() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (itemId) => {
      await apiClient.delete(`/student/portfolio/${itemId}`);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["student-portfolio"] }),
  });
}
