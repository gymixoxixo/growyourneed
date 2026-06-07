import { useQuery } from "@tanstack/react-query";
import type {
  StudentAnnouncement,
  StudentAnnouncementListFilters,
  StudentAnnouncementListResponse,
} from "../../../shared/student-announcements";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type {
  StudentAnnouncement,
  StudentAnnouncementAudience,
  StudentAnnouncementListFilters,
  StudentAnnouncementListResponse,
  StudentAnnouncementPriority,
} from "../../../shared/student-announcements";

export const STUDENT_ANNOUNCEMENTS_QUERY_KEY = [
  "student-announcements",
] as const;
const ANNOUNCEMENT_LIVE_EVENTS = ["announcement.updated"] as const;
const STUDENT_ANNOUNCEMENT_LIVE_QUERY_KEYS = [
  STUDENT_ANNOUNCEMENTS_QUERY_KEY,
] as const;

function normalizeFilters(
  filters?: StudentAnnouncementListFilters,
): StudentAnnouncementListFilters {
  return {
    q: filters?.q?.trim() || undefined,
    target_audience: filters?.target_audience,
    priority: filters?.priority,
  };
}

export function useStudentAnnouncements(
  filters?: StudentAnnouncementListFilters,
) {
  const normalizedFilters = normalizeFilters(filters);

  useSchoolLiveUpdates(
    ANNOUNCEMENT_LIVE_EVENTS,
    STUDENT_ANNOUNCEMENT_LIVE_QUERY_KEYS,
  );

  return useQuery<StudentAnnouncement[]>({
    queryKey: [
      ...STUDENT_ANNOUNCEMENTS_QUERY_KEY,
      normalizedFilters.q ?? null,
      normalizedFilters.target_audience ?? null,
      normalizedFilters.priority ?? null,
    ],
    queryFn: async () => {
      const { data } = await apiClient.get<StudentAnnouncementListResponse>(
        "/student/announcements",
        {
          params: normalizedFilters,
        },
      );
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
