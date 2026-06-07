import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type {
  Announcement,
  AnnouncementPriority,
  AnnouncementStatus,
  CreateAnnouncementPayload,
  UpdateAnnouncementPayload,
} from "../../types";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export interface AnnouncementFilters {
  status?: AnnouncementStatus;
  priority?: AnnouncementPriority;
}

const TEACHER_ANNOUNCEMENTS_QUERY_KEY = ["teacher-announcements"] as const;
const ANNOUNCEMENT_LIVE_EVENTS = ["announcement.updated"] as const;
const TEACHER_ANNOUNCEMENT_LIVE_QUERY_KEYS = [
  TEACHER_ANNOUNCEMENTS_QUERY_KEY,
] as const;

interface TeacherAnnouncementListResponse {
  status: "success";
  results: number;
  data: Announcement[];
}

interface TeacherAnnouncementResponse {
  status: "success";
  data: Announcement;
}

export function useTeacherAnnouncements(filters?: AnnouncementFilters) {
  useSchoolLiveUpdates(
    ANNOUNCEMENT_LIVE_EVENTS,
    TEACHER_ANNOUNCEMENT_LIVE_QUERY_KEYS,
  );

  return useQuery<Announcement[]>({
    queryKey: [...TEACHER_ANNOUNCEMENTS_QUERY_KEY, filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.status) params.set("status", filters.status);
      if (filters?.priority) params.set("priority", filters.priority);
      const q = params.toString();
      const { data } = await apiClient.get<TeacherAnnouncementListResponse>(
        `/teacher/announcements${q ? `?${q}` : ""}`,
      );
      return data.data;
    },
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useTeacherAnnouncement(id: string) {
  useSchoolLiveUpdates(
    ANNOUNCEMENT_LIVE_EVENTS,
    TEACHER_ANNOUNCEMENT_LIVE_QUERY_KEYS,
  );

  return useQuery<Announcement>({
    queryKey: [...TEACHER_ANNOUNCEMENTS_QUERY_KEY, id],
    queryFn: async () => {
      const { data } = await apiClient.get<TeacherAnnouncementResponse>(
        `/teacher/announcements/${id}`,
      );
      return data.data;
    },
    enabled: !!id,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useCreateTeacherAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateAnnouncementPayload) => {
      const { data } = await apiClient.post<TeacherAnnouncementResponse>(
        "/teacher/announcements",
        payload,
      );
      return data.data;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: TEACHER_ANNOUNCEMENTS_QUERY_KEY }),
  });
}

export function useUpdateTeacherAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateAnnouncementPayload) => {
      const { data } = await apiClient.put<TeacherAnnouncementResponse>(
        `/teacher/announcements/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: TEACHER_ANNOUNCEMENTS_QUERY_KEY }),
  });
}

export function useDeleteTeacherAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/announcements/${id}`);
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: TEACHER_ANNOUNCEMENTS_QUERY_KEY }),
  });
}

/** Publish a draft announcement instantly. */
export function usePublishAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.put<TeacherAnnouncementResponse>(
        `/teacher/announcements/${id}/publish`,
      );
      return data.data;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: TEACHER_ANNOUNCEMENTS_QUERY_KEY }),
  });
}

/** Archive a published announcement. */
export function useArchiveAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.put<TeacherAnnouncementResponse>(
        `/teacher/announcements/${id}/archive`,
      );
      return data.data;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: TEACHER_ANNOUNCEMENTS_QUERY_KEY }),
  });
}
