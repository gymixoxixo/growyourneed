import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  CreateTeacherMeetingPayload,
  SaveTeacherOfficeHourSlotPayload,
  TeacherMeeting,
  TeacherMeetingListFilters,
  TeacherMeetingListResponse,
  TeacherMeetingResponse,
  TeacherOfficeHourSlot,
  TeacherOfficeHoursResponse,
  UpdateTeacherMeetingPayload,
} from "../../../shared/teacher-meetings";
import apiClient from "../../lib/api-client";

export type {
  CreateTeacherMeetingPayload,
  SaveTeacherOfficeHourSlotPayload,
  TeacherMeeting,
  TeacherMeetingListFilters,
  TeacherMeetingListResponse,
  TeacherMeetingResponse,
  TeacherOfficeHourSlot,
  TeacherOfficeHoursResponse,
  UpdateTeacherMeetingPayload,
};

export const TEACHER_MEETINGS_QUERY_KEY = ["teacher-meetings"] as const;
export const TEACHER_OFFICE_HOURS_QUERY_KEY = [
  "teacher-office-hours",
] as const;

export function useTeacherMeetings(filters?: TeacherMeetingListFilters) {
  return useQuery<TeacherMeeting[]>({
    queryKey: [...TEACHER_MEETINGS_QUERY_KEY, filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.status) {
        params.set("status", filters.status);
      }
      if (filters?.upcoming) {
        params.set("upcoming", "true");
      }

      const query = params.toString();
      const { data } = await apiClient.get<TeacherMeetingListResponse>(
        `/teacher/meetings${query ? `?${query}` : ""}`,
      );
      return data.data;
    },
  });
}

export function useCreateTeacherMeeting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateTeacherMeetingPayload) => {
      const { data } = await apiClient.post<TeacherMeetingResponse>(
        "/teacher/meetings",
        payload,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: TEACHER_MEETINGS_QUERY_KEY }),
  });
}

export function useUpdateTeacherMeeting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: UpdateTeacherMeetingPayload & { id: string }) => {
      const { data } = await apiClient.put<TeacherMeetingResponse>(
        `/teacher/meetings/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: TEACHER_MEETINGS_QUERY_KEY }),
  });
}

export function useDeleteTeacherMeeting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/meetings/${id}`);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: TEACHER_MEETINGS_QUERY_KEY }),
  });
}

export function useTeacherOfficeHours() {
  return useQuery<TeacherOfficeHourSlot[]>({
    queryKey: TEACHER_OFFICE_HOURS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<TeacherOfficeHoursResponse>(
        "/teacher/meetings/office-hours",
      );
      return data.data;
    },
  });
}

export function useSaveTeacherOfficeHours() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (slots: SaveTeacherOfficeHourSlotPayload[]) => {
      const { data } = await apiClient.put<TeacherOfficeHoursResponse>(
        "/teacher/meetings/office-hours",
        { slots },
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: TEACHER_OFFICE_HOURS_QUERY_KEY,
      }),
  });
}
