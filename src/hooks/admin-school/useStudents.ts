import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import apiClient from "../../lib/api-client";
import type {
  ApiError,
  CreateStudentPayload,
  Student,
  UpdateStudentPayload,
} from "../../types";

export function useStudents() {
  return useQuery<Student[]>({
    queryKey: ["students"],
    queryFn: async () => {
      const { data } = await apiClient.get("/students");
      return data.data;
    },
  });
}

export function useCreateStudent() {
  const queryClient = useQueryClient();
  return useMutation<Student, ApiError, CreateStudentPayload>({
    mutationFn: async (newStudent) => {
      const { data } = await apiClient.post("/students", newStudent);
      return data.data as Student;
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
  return useMutation<Student, ApiError, UpdateStudentPayload>({
    mutationFn: async ({ id, ...student }) => {
      const { data } = await apiClient.put(`/students/${id}`, student);
      return data.data as Student;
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
  return useMutation<void, ApiError, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`/students/${id}`);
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
