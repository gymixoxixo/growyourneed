import { useQuery } from "@tanstack/react-query";
import type {
  ParentAnnouncement,
  ParentAnnouncementAudience,
  ParentAnnouncementListResponse,
  ParentAnnouncementStatus,
} from "../../../shared/parent-announcements";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type {
  ParentAnnouncement,
  ParentAnnouncementAudience,
  ParentAnnouncementListResponse,
  ParentAnnouncementStatus,
};

export const PARENT_ANNOUNCEMENTS_QUERY_KEY = [
  "parent-announcements",
] as const;
const ANNOUNCEMENT_LIVE_EVENTS = ["announcement.updated"] as const;
const PARENT_ANNOUNCEMENT_LIVE_QUERY_KEYS = [
  PARENT_ANNOUNCEMENTS_QUERY_KEY,
] as const;

export function useParentAnnouncements() {
  useSchoolLiveUpdates(
    ANNOUNCEMENT_LIVE_EVENTS,
    PARENT_ANNOUNCEMENT_LIVE_QUERY_KEYS,
  );

  return useQuery<ParentAnnouncement[]>({
    queryKey: PARENT_ANNOUNCEMENTS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ParentAnnouncementListResponse>(
          "/parent/announcements",
        );
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
