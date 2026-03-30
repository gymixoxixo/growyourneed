import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import apiClient from "../../lib/api-client";
import { mergeStoredUser } from "../../lib/auth-session";
import type { ApiError } from "../../types";

export interface IndividualProfile {
  id: string;
  email: string;
  name: string;
  role: "individual";
  phone: string | null;
  avatar_url: string | null;
  school_id: string | null;
  individual_account_id: string | null;
  is_super_admin?: number;
}

export function useIndividualProfile() {
  return useQuery<IndividualProfile>({
    queryKey: ["individual", "account", "profile"],
    queryFn: async () => {
      const { data } = await apiClient.get("/auth/me");
      return data.data;
    },
  });
}

export function useUpdateIndividualProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: {
      name?: string;
      email?: string;
      phone?: string;
      avatar_url?: string;
    }) => {
      const { data } = await apiClient.patch("/auth/me", payload);
      return data.data as IndividualProfile;
    },
    onSuccess: (profile) => {
      mergeStoredUser(profile);
      queryClient.invalidateQueries({
        queryKey: ["individual", "account", "profile"],
      });
      queryClient.invalidateQueries({ queryKey: ["me"] });
      toast.success("Account updated");
    },
    onError: (error: ApiError) => {
      toast.error(error.response?.data?.message || "Failed to update account");
    },
  });
}

export function useUploadIndividualAvatar() {
  const updateProfile = useUpdateIndividualProfile();

  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await apiClient.post("/uploads/avatars", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data.data as { url: string };
    },
    onSuccess: async ({ url }) => {
      await updateProfile.mutateAsync({ avatar_url: url });
      toast.success("Avatar updated");
    },
    onError: (error: ApiError) => {
      toast.error(error.response?.data?.message || "Failed to upload avatar");
    },
  });
}

export function useChangeIndividualPassword() {
  return useMutation({
    mutationFn: async (payload: {
      currentPassword: string;
      newPassword: string;
    }) => {
      const { data } = await apiClient.post("/auth/change-password", payload);
      return data;
    },
    onSuccess: () => toast.success("Password changed"),
    onError: (error: ApiError) => {
      toast.error(error.response?.data?.message || "Failed to change password");
    },
  });
}

export interface IndividualAccountStats {
  sessions: number;
  completion_rate: number;
  documents: number;
  days_active: number;
}

export function useIndividualAccountStats() {
  return useQuery<IndividualAccountStats>({
    queryKey: ["individual", "account", "stats"],
    queryFn: async () => {
      const { data } = await apiClient.get("/auth/me/stats");
      return data.data;
    },
  });
}
