import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminEnrollment,
  AdminEnrollmentCreatePayload,
  AdminEnrollmentDeleteResponse,
  AdminEnrollmentFilters,
  AdminEnrollmentListResponse,
  AdminEnrollmentResponse,
  AdminEnrollmentStatus,
  AdminEnrollmentStatusPayload,
} from "../../../shared/admin-enrollment";
import apiClient from "../../lib/api-client";

export type EnrollmentStatus = AdminEnrollmentStatus;
export type EnrollmentWithDetails = AdminEnrollment;
export type CreateEnrollmentPayload = AdminEnrollmentCreatePayload;

function enrollmentFiltersKey(filters?: AdminEnrollmentFilters) {
  return {
    status: filters?.status ?? "",
    student_id: filters?.student_id ?? "",
    course_id: filters?.course_id ?? "",
    page: filters?.page ?? 1,
    limit: filters?.limit ?? 25,
  };
}

function enrollmentParams(filters?: AdminEnrollmentFilters) {
  const params: AdminEnrollmentFilters = {};
  if (filters?.status) params.status = filters.status;
  if (filters?.student_id) params.student_id = filters.student_id;
  if (filters?.course_id) params.course_id = filters.course_id;
  if (filters?.page) params.page = filters.page;
  if (filters?.limit) params.limit = filters.limit;
  return params;
}

function invalidateEnrollments(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ["enrollments"] });
}

export function useEnrollments(filters?: AdminEnrollmentFilters) {
  return useQuery<AdminEnrollment[]>({
    queryKey: ["enrollments", enrollmentFiltersKey(filters)],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminEnrollmentListResponse>(
        "/enrollment",
        { params: enrollmentParams(filters) },
      );
      return data.data;
    },
  });
}

export function useCreateEnrollment() {
  const queryClient = useQueryClient();
  return useMutation<AdminEnrollment, Error, AdminEnrollmentCreatePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminEnrollmentResponse>(
        "/enrollment",
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      invalidateEnrollments(queryClient);
    },
  });
}

export function useUpdateEnrollmentStatus() {
  const queryClient = useQueryClient();
  return useMutation<AdminEnrollment, Error, AdminEnrollmentStatusPayload>({
    mutationFn: async ({ id, status }) => {
      const { data } = await apiClient.patch<AdminEnrollmentResponse>(
        `/enrollment/${id}/status`,
        { status },
      );
      return data.data;
    },
    onSuccess: () => {
      invalidateEnrollments(queryClient);
    },
  });
}

export function useDeleteEnrollment() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminEnrollmentDeleteResponse>(
        `/enrollment/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => {
      invalidateEnrollments(queryClient);
    },
  });
}
