import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface ParentUser {
  id: string;
  name: string;
  email: string;
  role: string;
  phone: string | null;
  avatar_url: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface UpdateParentProfilePayload {
  name?: string;
  email?: string;
  phone?: string;
  avatar_url?: string;
}

export function useParentProfile() {
  return useQuery<ParentUser>({
    queryKey: ["parent-profile"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ParentUser;
      }>("/parent/profile");
      return data.data;
    },
  });
}

export function useUpdateParentProfile() {
  const queryClient = useQueryClient();
  return useMutation<ParentUser, Error, UpdateParentProfilePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.put<{
        status: string;
        data: ParentUser;
      }>("/parent/profile", payload);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parent-profile"] });
    },
  });
}
