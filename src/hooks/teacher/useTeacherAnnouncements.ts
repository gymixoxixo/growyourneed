import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type {
  Announcement,
  AnnouncementPriority,
  AnnouncementStatus,
  CreateAnnouncementPayload,
  UpdateAnnouncementPayload,
} from "../../types";

export interface AnnouncementFilters {
  status?: AnnouncementStatus;
  priority?: AnnouncementPriority;
}

export function useTeacherAnnouncements(filters?: AnnouncementFilters) {
  return useQuery<Announcement[]>({
    queryKey: ["teacher-announcements", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.status) params.set("status", filters.status);
      if (filters?.priority) params.set("priority", filters.priority);
      const q = params.toString();
      const { data } = await apiClient.get(
        `/teacher/announcements${q ? `?${q}` : ""}`,
      );
      return data.data as Announcement[];
    },
  });
}

export function useTeacherAnnouncement(id: string) {
  return useQuery<Announcement>({
    queryKey: ["teacher-announcements", id],
    queryFn: async () => {
      const { data } = await apiClient.get(`/teacher/announcements/${id}`);
      return data.data as Announcement;
    },
    enabled: !!id,
  });
}

export function useCreateTeacherAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateAnnouncementPayload) => {
      const { data } = await apiClient.post("/teacher/announcements", payload);
      return data.data as Announcement;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["teacher-announcements"] }),
  });
}

export function useUpdateTeacherAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateAnnouncementPayload) => {
      const { data } = await apiClient.put(
        `/teacher/announcements/${id}`,
        payload,
      );
      return data.data as Announcement;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["teacher-announcements"] }),
  });
}

export function useDeleteTeacherAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/announcements/${id}`);
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["teacher-announcements"] }),
  });
}

/** Publish a draft announcement instantly. */
export function usePublishAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.put(
        `/teacher/announcements/${id}/publish`,
      );
      return data.data as Announcement;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["teacher-announcements"] }),
  });
}

/** Archive a published announcement. */
export function useArchiveAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.put(
        `/teacher/announcements/${id}/archive`,
      );
      return data.data as Announcement;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["teacher-announcements"] }),
  });
}
