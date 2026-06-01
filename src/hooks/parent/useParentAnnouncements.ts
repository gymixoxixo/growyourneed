import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export interface ParentAnnouncement {
  id: string;
  title: string;
  content: string;
  author_id: string | null;
  author_name: string | null;
  target_audience: string;
  status: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const PARENT_ANNOUNCEMENTS_QUERY_KEY = ["parent-announcements"] as const;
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
      const { data } = await apiClient.get<{
        status: string;
        data: ParentAnnouncement[];
      }>("/parent/announcements");
      return data.data ?? [];
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

