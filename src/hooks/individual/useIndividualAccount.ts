import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import apiClient from "../../lib/api-client";
import { mergeStoredUser } from "../../lib/auth-session";
import type { ApiError } from "../../types";
import { individualQueryKeys } from "../../types/individual";
import {
  invalidateIndividualAccountIdentityCaches,
  invalidateIndividualProfileCaches,
  invalidateIndividualSecurityCaches,
} from "./cache";

interface IndividualApiResponse<T> {
  status: "success";
  data: T;
}

interface IndividualMessageResponse {
  status: "success";
  message?: string;
}

export interface IndividualProfile {
  id: string;
  email: string;
  name: string;
  role: "individual";
  phone: string | null;
  avatar_url: string | null;
  school_id: null;
  individual_account_id: string;
  is_super_admin?: number;
}

export interface UpdateIndividualProfilePayload {
  name?: string;
  email?: string;
  phone?: string | null;
  avatar_url?: string | null;
}

interface IndividualAvatarUploadResult {
  id: string;
  url: string;
}

export interface ChangeIndividualPasswordPayload {
  currentPassword: string;
  newPassword: string;
}

const getApiErrorMessage = (error: ApiError, fallback: string) =>
  error.response?.data?.message || error.message || fallback;

const changesAccountIdentity = (payload: UpdateIndividualProfilePayload) =>
  payload.name !== undefined || payload.email !== undefined;

export function useIndividualProfile() {
  return useQuery<IndividualProfile>({
    queryKey: individualQueryKeys.accountProfile(),
    queryFn: async () => {
      const { data } = await apiClient.get<IndividualApiResponse<IndividualProfile>>(
        "/auth/me",
      );
      return data.data;
    },
  });
}

export function useUpdateIndividualProfile() {
  const queryClient = useQueryClient();

  return useMutation<IndividualProfile, ApiError, UpdateIndividualProfilePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.patch<IndividualApiResponse<IndividualProfile>>(
        "/auth/me",
        payload,
      );
      return data.data;
    },
    onSuccess: (profile, variables) => {
      mergeStoredUser(profile);
      if (changesAccountIdentity(variables)) {
        invalidateIndividualAccountIdentityCaches(queryClient);
      } else {
        invalidateIndividualProfileCaches(queryClient);
      }
      toast.success("Account updated");
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to update account"));
    },
  });
}

export function useUploadIndividualAvatar() {
  const queryClient = useQueryClient();

  return useMutation<IndividualProfile, ApiError, File>({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const uploadResponse = await apiClient.post<
        IndividualApiResponse<IndividualAvatarUploadResult>
      >("/uploads/avatars", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const profileResponse = await apiClient.patch<
        IndividualApiResponse<IndividualProfile>
      >("/auth/me", {
        avatar_url: uploadResponse.data.data.url,
      });

      return profileResponse.data.data;
    },
    onSuccess: (profile) => {
      mergeStoredUser(profile);
      invalidateIndividualProfileCaches(queryClient);
      toast.success("Avatar updated");
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to upload avatar"));
    },
  });
}

export function useChangeIndividualPassword() {
  const queryClient = useQueryClient();

  return useMutation<IndividualMessageResponse, ApiError, ChangeIndividualPasswordPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<IndividualMessageResponse>(
        "/auth/change-password",
        payload,
      );
      return data;
    },
    onSuccess: () => {
      invalidateIndividualSecurityCaches(queryClient);
      toast.success("Password changed");
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to change password"));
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
    queryKey: individualQueryKeys.accountStats(),
    queryFn: async () => {
      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualAccountStats>
      >("/auth/me/stats");
      return data.data;
    },
  });
}
