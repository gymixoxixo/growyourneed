import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../lib/api-client";

export function useUserPreferences<T>(category: string) {
  return useQuery<T | null>({
    queryKey: ["user-preferences", category],
    queryFn: async () => {
      const { data } = await apiClient.get(`/user-preferences/${category}`);
      return data.data as T | null;
    },
  });
}

export function useSaveUserPreferences(category: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (preferences: object) => {
      const { data } = await apiClient.put(`/user-preferences/${category}`, {
        preferences,
      });
      return data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["user-preferences", category],
      }),
  });
}
