import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminCourse,
  AdminCourseCreatePayload,
  AdminCourseDeleteResponse,
  AdminCourseFilters,
  AdminCourseListResponse,
  AdminCourseResponse,
  AdminCourseStatus,
  AdminCourseUpdatePayload,
} from "../../../shared/admin-course-schedule";
import apiClient from "../../lib/api-client";

const COURSES_QUERY_KEY = ["courses"] as const;

export type Course = AdminCourse;
export type CourseStatus = AdminCourseStatus;
export type CreateCoursePayload = AdminCourseCreatePayload;
export type UpdateCoursePayload = AdminCourseUpdatePayload;

function courseFiltersKey(filters?: AdminCourseFilters) {
  return {
    status: filters?.status ?? null,
    search: filters?.search ?? null,
  };
}

function courseRequestParams(filters?: AdminCourseFilters) {
  return {
    status: filters?.status || undefined,
    search: filters?.search?.trim() || undefined,
  };
}

export function useCourses(filters?: AdminCourseFilters) {
  return useQuery<AdminCourse[]>({
    queryKey: [...COURSES_QUERY_KEY, courseFiltersKey(filters)],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminCourseListResponse>("/courses", {
        params: courseRequestParams(filters),
      });
      return data.data;
    },
  });
}

export function useCreateCourse() {
  const queryClient = useQueryClient();
  return useMutation<AdminCourse, Error, AdminCourseCreatePayload>({
    mutationFn: async (course) => {
      const { data } = await apiClient.post<AdminCourseResponse>(
        "/courses",
        course,
      );
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: COURSES_QUERY_KEY }),
  });
}

export function useUpdateCourse() {
  const queryClient = useQueryClient();
  return useMutation<AdminCourse, Error, AdminCourseUpdatePayload>({
    mutationFn: async ({ id, ...course }) => {
      const { data } = await apiClient.put<AdminCourseResponse>(
        `/courses/${id}`,
        course,
      );
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: COURSES_QUERY_KEY }),
  });
}

export function useDeleteCourse() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<AdminCourseDeleteResponse>(
        `/courses/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: COURSES_QUERY_KEY }),
  });
}
