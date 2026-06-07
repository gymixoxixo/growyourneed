import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminScheduleCreatePayload,
  AdminScheduleDeleteResponse,
  AdminScheduleEntry,
  AdminScheduleFilters,
  AdminScheduleListResponse,
  AdminScheduleResponse,
  AdminScheduleUpdatePayload,
} from "../../../shared/admin-course-schedule";
import apiClient from "../../lib/api-client";

const SCHEDULE_QUERY_KEY = ["schedule"] as const;

export type ScheduleEntry = AdminScheduleEntry;
export type CreateSchedulePayload = AdminScheduleCreatePayload;
export type UpdateSchedulePayload = AdminScheduleUpdatePayload;

function scheduleFiltersKey(filters?: AdminScheduleFilters) {
  return {
    day_of_week: filters?.day_of_week ?? null,
    teacher_id: filters?.teacher_id ?? null,
    course_id: filters?.course_id ?? null,
    room: filters?.room ?? null,
  };
}

function scheduleRequestParams(filters?: AdminScheduleFilters) {
  return {
    day_of_week: filters?.day_of_week || undefined,
    teacher_id: filters?.teacher_id || undefined,
    course_id: filters?.course_id || undefined,
    room: filters?.room?.trim() || undefined,
  };
}

export function useSchedule(filters?: AdminScheduleFilters) {
  return useQuery<AdminScheduleEntry[]>({
    queryKey: [...SCHEDULE_QUERY_KEY, scheduleFiltersKey(filters)],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminScheduleListResponse>(
        "/schedule",
        { params: scheduleRequestParams(filters) },
      );
      return data.data;
    },
  });
}

export function useCreateScheduleEntry() {
  const queryClient = useQueryClient();
  return useMutation<AdminScheduleEntry, Error, AdminScheduleCreatePayload>({
    mutationFn: async (entry) => {
      const { data } = await apiClient.post<AdminScheduleResponse>(
        "/schedule",
        entry,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_KEY }),
  });
}

export function useUpdateScheduleEntry() {
  const queryClient = useQueryClient();
  return useMutation<AdminScheduleEntry, Error, AdminScheduleUpdatePayload>({
    mutationFn: async ({ id, ...entry }) => {
      const { data } = await apiClient.put<AdminScheduleResponse>(
        `/schedule/${id}`,
        entry,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_KEY }),
  });
}

export function useDeleteScheduleEntry() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<AdminScheduleDeleteResponse>(
        `/schedule/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_KEY }),
  });
}
