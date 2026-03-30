import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import apiClient from "../../lib/api-client";
import type {
  ApiError,
  CreateGradePayload,
  Grade,
  UpdateGradePayload,
} from "../../types";

export function useGrades() {
  return useQuery<Grade[]>({
    queryKey: ["grades"],
    queryFn: async () => {
      const { data } = await apiClient.get("/grades");
      return data.data;
    },
  });
}

export function useCreateGrade() {
  const queryClient = useQueryClient();
  return useMutation<Grade, ApiError, CreateGradePayload>({
    mutationFn: async (grade) => {
      const { data } = await apiClient.post("/grades", grade);
      return data.data as Grade;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grades"] });
      toast.success("Grade created successfully");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to create grade");
    },
  });
}

export function useUpdateGrade() {
  const queryClient = useQueryClient();
  return useMutation<Grade, ApiError, UpdateGradePayload>({
    mutationFn: async ({ id, ...grade }) => {
      const { data } = await apiClient.put(`/grades/${id}`, grade);
      return data.data as Grade;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grades"] });
      toast.success("Grade updated successfully");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to update grade");
    },
  });
}

export function useDeleteGrade() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`/grades/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grades"] });
      toast.success("Grade deleted successfully");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to delete grade");
    },
  });
}
