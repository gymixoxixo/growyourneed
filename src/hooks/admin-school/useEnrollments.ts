import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import apiClient from "../../lib/api-client";
import type {
  ApiError,
  CreateEnrollmentPayload,
  EnrollmentStatus,
  EnrollmentWithDetails,
} from "../../types";

export function useEnrollments(filters?: {
  status?: string;
  student_id?: string;
  course_id?: string;
}) {
  const params = new URLSearchParams();
  if (filters?.status) params.set("status", filters.status);
  if (filters?.student_id) params.set("student_id", filters.student_id);
  if (filters?.course_id) params.set("course_id", filters.course_id);
  const qs = params.toString();

  return useQuery<EnrollmentWithDetails[]>({
    queryKey: ["enrollments", filters],
    queryFn: async () => {
      const { data } = await apiClient.get(`/enrollment${qs ? `?${qs}` : ""}`);
      return data.data;
    },
  });
}

export function useCreateEnrollment() {
  const queryClient = useQueryClient();
  return useMutation<EnrollmentWithDetails, ApiError, CreateEnrollmentPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post("/enrollment", payload);
      return data.data as EnrollmentWithDetails;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      toast.success("Student enrolled successfully");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to enroll student");
    },
  });
}

export function useUpdateEnrollmentStatus() {
  const queryClient = useQueryClient();
  return useMutation<
    EnrollmentWithDetails,
    ApiError,
    { id: string; status: EnrollmentStatus }
  >({
    mutationFn: async ({ id, status }) => {
      const { data } = await apiClient.patch(`/enrollment/${id}/status`, {
        status,
      });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      toast.success("Enrollment status updated");
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message || "Failed to update enrollment status",
      );
    },
  });
}

export function useDeleteEnrollment() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`/enrollment/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      toast.success("Enrollment removed successfully");
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message || "Failed to remove enrollment",
      );
    },
  });
}
