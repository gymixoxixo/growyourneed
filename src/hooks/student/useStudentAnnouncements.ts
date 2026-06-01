import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export interface StudentAnnouncement {
  id: string;
  title: string;
  content: string;
  author_name: string | null;
  target_audience: string;
  status: string;
  school_id: string;
  created_at: string;
}

const STUDENT_ANNOUNCEMENTS_QUERY_KEY = ["student-announcements"] as const;
const ANNOUNCEMENT_LIVE_EVENTS = ["announcement.updated"] as const;
const STUDENT_ANNOUNCEMENT_LIVE_QUERY_KEYS = [
  STUDENT_ANNOUNCEMENTS_QUERY_KEY,
] as const;

export function useStudentAnnouncements() {
  useSchoolLiveUpdates(
    ANNOUNCEMENT_LIVE_EVENTS,
    STUDENT_ANNOUNCEMENT_LIVE_QUERY_KEYS,
  );

  return useQuery<StudentAnnouncement[]>({
    queryKey: STUDENT_ANNOUNCEMENTS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get("/student/announcements");
      return (data.data ?? []) as StudentAnnouncement[];
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
