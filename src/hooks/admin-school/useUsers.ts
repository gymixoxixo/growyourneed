import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import type {
  AdminSchoolUser,
  AdminSchoolUserCreatePayload,
  AdminSchoolUserDeleteResponse,
  AdminSchoolUserListParams,
  AdminSchoolUserListResponse,
  AdminSchoolUserPasswordResetPayload,
  AdminSchoolUserPasswordResetResponse,
  AdminSchoolUserResponse,
  AdminSchoolRolePermissionsData,
  AdminSchoolRolePermissionsResponse,
  AdminSchoolUserUpdatePayload,
} from "../../../shared/admin-users";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";

interface UserListResponse {
  data: AdminSchoolUser[];
  pagination: AdminSchoolUserListResponse["pagination"];
}

export function useUsers(params?: AdminSchoolUserListParams) {
  return useQuery<UserListResponse>({
    queryKey: ["users", params],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminSchoolUserListResponse>(
        "/users",
        { params },
      );
      return { data: data.data, pagination: data.pagination };
    },
  });
}

export function useUserRolePermissions() {
  return useQuery<AdminSchoolRolePermissionsData>({
    queryKey: ["users", "role-permissions"],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminSchoolRolePermissionsResponse>(
        "/users/role-permissions",
      );
      return data.data;
    },
    staleTime: Infinity,
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation<AdminSchoolUser, ApiError, AdminSchoolUserCreatePayload>({
    mutationFn: async (newUser) => {
      const { data } = await apiClient.post<AdminSchoolUserResponse>(
        "/users",
        newUser,
      );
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
  return useMutation<AdminSchoolUser, ApiError, AdminSchoolUserUpdatePayload>({
    mutationFn: async ({ id, ...user }) => {
      const { data } = await apiClient.put<AdminSchoolUserResponse>(
        `/users/${id}`,
        user,
      );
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
  return useMutation<string, ApiError, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminSchoolUserDeleteResponse>(
        `/users/${id}`,
      );
      return data.data.id;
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
  return useMutation<
    string,
    ApiError,
    AdminSchoolUserPasswordResetPayload
  >({
    mutationFn: async ({ id, newPassword }) => {
      const { data } = await apiClient.patch<AdminSchoolUserPasswordResetResponse>(
        `/users/${id}/reset-password`,
        { newPassword },
      );
      return data.data.id;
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
