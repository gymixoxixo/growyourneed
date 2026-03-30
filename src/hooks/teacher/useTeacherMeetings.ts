import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface TeacherMeeting {
  id: string;
  title: string;
  with_name: string | null;
  meeting_type: "video" | "in-person" | "phone";
  meeting_date: string | null;
  start_time: string | null;
  duration_minutes: number | null;
  location: string | null;
  video_link: string | null;
  notes: string | null;
  teacher_id: string;
  status: "scheduled" | "completed" | "cancelled";
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface CreateMeetingPayload {
  title: string;
  with_name?: string;
  meeting_type?: "video" | "in-person" | "phone";
  meeting_date?: string;
  start_time?: string;
  duration_minutes?: number;
  location?: string;
  video_link?: string;
  notes?: string;
}

export interface UpdateMeetingPayload extends Partial<CreateMeetingPayload> {
  id: string;
  status?: "scheduled" | "completed" | "cancelled";
}

export function useTeacherMeetings(filters?: {
  status?: string;
  upcoming?: boolean;
}) {
  return useQuery({
    queryKey: ["teacher-meetings", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.status) params.set("status", filters.status);
      if (filters?.upcoming) params.set("upcoming", "true");
      const q = params.toString();
      const { data } = await apiClient.get(
        `/teacher/meetings${q ? `?${q}` : ""}`,
      );
      return data.data as TeacherMeeting[];
    },
  });
}

export function useCreateTeacherMeeting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateMeetingPayload) => {
      const { data } = await apiClient.post("/teacher/meetings", payload);
      return data.data as TeacherMeeting;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-meetings"] }),
  });
}

export function useUpdateTeacherMeeting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateMeetingPayload) => {
      const { data } = await apiClient.put(`/teacher/meetings/${id}`, payload);
      return data.data as TeacherMeeting;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-meetings"] }),
  });
}

export function useDeleteTeacherMeeting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/meetings/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-meetings"] }),
  });
}

// ── Office Hours ─────────────────────────────────────────────────────────────

export interface OfficeHourSlot {
  id?: string;
  teacher_id?: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  location: string;
  enabled: boolean;
  school_id?: string;
  created_at?: string;
  updated_at?: string;
}

export function useTeacherOfficeHours() {
  return useQuery({
    queryKey: ["teacher-office-hours"],
    queryFn: async () => {
      const { data } = await apiClient.get("/teacher/meetings/office-hours");
      return (
        data.data as Array<OfficeHourSlot & { enabled: number | boolean }>
      ).map((s) => ({ ...s, enabled: Boolean(s.enabled) }));
    },
  });
}

export function useSaveTeacherOfficeHours() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (
      slots: Array<{
        day_of_week: string;
        start_time: string;
        end_time: string;
        location?: string;
        enabled: boolean;
      }>,
    ) => {
      const { data } = await apiClient.put("/teacher/meetings/office-hours", {
        slots,
      });
      return data.data as OfficeHourSlot[];
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["teacher-office-hours"] }),
  });
}
