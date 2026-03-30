import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import apiClient from "../../lib/api-client";
import type {
  ApiError,
  CreateUserPayload,
  PaginationMeta,
  UpdateUserPayload,
  User,
  UserListParams,
} from "../../types";

interface UserListResponse {
  data: User[];
  pagination: PaginationMeta;
}

export function useUsers(params?: UserListParams) {
  return useQuery<UserListResponse>({
    queryKey: ["users", params],
    queryFn: async () => {
      const { data } = await apiClient.get("/users", { params });
      return { data: data.data, pagination: data.pagination };
    },
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation<User, ApiError, CreateUserPayload>({
    mutationFn: async (newUser) => {
      const { data } = await apiClient.post("/users", newUser);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success("User created successfully");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to create user");
    },
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();
  return useMutation<User, ApiError, UpdateUserPayload>({
    mutationFn: async ({ id, ...user }) => {
      const { data } = await apiClient.put(`/users/${id}`, user);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success("User updated successfully");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to update user");
    },
  });
}

export function useDeleteUser() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`/users/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success("User deleted successfully");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to delete user");
    },
  });
}

export function useResetUserPassword() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, { id: string; newPassword: string }>({
    mutationFn: async ({ id, newPassword }) => {
      await apiClient.patch(`/users/${id}/reset-password`, { newPassword });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success("Password reset successfully");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to reset password");
    },
  });
}
