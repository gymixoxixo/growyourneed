import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminTeacherReview,
  AdminTeacherReviewCreatePayload,
  AdminTeacherReviewDeleteResponse,
  AdminTeacherReviewFilters,
  AdminTeacherReviewListResponse,
  AdminTeacherReviewResponse,
  AdminTeacherReviewStatus,
  AdminTeacherReviewUpdatePayload,
} from "../../../shared/admin-hr-performance";
import apiClient from "../../lib/api-client";

export type TeacherReview = AdminTeacherReview;
export type TeacherReviewStatus = AdminTeacherReviewStatus;
export type CreateReviewPayload = AdminTeacherReviewCreatePayload;
export type UpdateReviewPayload = AdminTeacherReviewUpdatePayload;

const TEACHER_REVIEWS_QUERY_KEY = ["teacher-reviews"] as const;

function teacherReviewKey(filters?: AdminTeacherReviewFilters) {
  return [
    ...TEACHER_REVIEWS_QUERY_KEY,
    {
      teacher_id: filters?.teacher_id ?? "",
      status: filters?.status ?? "",
      period: filters?.period ?? "",
    },
  ] as const;
}

export function useTeacherReviews(
  filtersOrTeacherId?: AdminTeacherReviewFilters | string,
) {
  const filters =
    typeof filtersOrTeacherId === "string"
      ? { teacher_id: filtersOrTeacherId }
      : filtersOrTeacherId;

  return useQuery<AdminTeacherReview[]>({
    queryKey: teacherReviewKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminTeacherReviewListResponse>(
        "/admin/reviews",
        {
          params: {
            teacher_id: filters?.teacher_id || undefined,
            status: filters?.status || undefined,
            period: filters?.period || undefined,
          },
        },
      );
      return data.data;
    },
  });
}

export function useCreateTeacherReview() {
  const queryClient = useQueryClient();
  return useMutation<AdminTeacherReview, Error, AdminTeacherReviewCreatePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminTeacherReviewResponse>(
        "/admin/reviews",
        payload,
      );
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TEACHER_REVIEWS_QUERY_KEY }),
  });
}

export function useUpdateTeacherReview() {
  const queryClient = useQueryClient();
  return useMutation<AdminTeacherReview, Error, AdminTeacherReviewUpdatePayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<AdminTeacherReviewResponse>(
        `/admin/reviews/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TEACHER_REVIEWS_QUERY_KEY }),
  });
}

export function useDeleteTeacherReview() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminTeacherReviewDeleteResponse>(
        `/admin/reviews/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TEACHER_REVIEWS_QUERY_KEY }),
  });
}
