import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import type {
  AdminStudent,
  AdminStudentCreatePayload,
  AdminStudentDeleteResponse,
  AdminStudentFilters,
  AdminStudentListResponse,
  AdminStudentResponse,
  AdminStudentUpdatePayload,
} from "../../../shared/admin-students";
import { adminStudentsMaxLimit } from "../../../shared/admin-students";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";

function studentFiltersKey(params?: AdminStudentFilters) {
  return {
    grade: params?.grade ?? null,
    status: params?.status ?? null,
    search: params?.search ?? null,
    page: params?.page ?? null,
    limit: params?.limit ?? null,
  };
}

export function useStudents(params?: AdminStudentFilters) {
  return useQuery<AdminStudent[]>({
    queryKey: ["students", studentFiltersKey(params)],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminStudentListResponse>(
        "/students",
        { params },
      );
      return data.data;
    },
  });
}

export function useStudentOptions(search?: string) {
  const trimmedSearch = search?.trim();
  return useStudents({
    limit: adminStudentsMaxLimit,
    search: trimmedSearch && trimmedSearch.length > 0 ? trimmedSearch : undefined,
  });
}

export function useCreateStudent() {
  const queryClient = useQueryClient();
  return useMutation<AdminStudent, ApiError, AdminStudentCreatePayload>({
    mutationFn: async (newStudent) => {
      const { data } = await apiClient.post<AdminStudentResponse>(
        "/students",
        newStudent,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      toast.success("Student created successfully");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to create student");
    },
  });
}

export function useUpdateStudent() {
  const queryClient = useQueryClient();
  return useMutation<AdminStudent, ApiError, AdminStudentUpdatePayload>({
    mutationFn: async ({ id, ...student }) => {
      const { data } = await apiClient.put<AdminStudentResponse>(
        `/students/${id}`,
        student,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      toast.success("Student updated successfully");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to update student");
    },
  });
}

export function useDeleteStudent() {
  const queryClient = useQueryClient();
  return useMutation<string, ApiError, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminStudentDeleteResponse>(
        `/students/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      toast.success("Student deleted successfully");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to delete student");
    },
  });
}
