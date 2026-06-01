import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export interface ParentScheduleSlot {
  id: string;
  student_id: string;
  student_name: string | null;
  course_id: string | null;
  course_name: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  room: string | null;
  day_of_week: string;
  period: number;
  start_time: string;
  end_time: string;
  school_id: string;
  created_at: string;
}

const PARENT_SCHEDULE_QUERY_KEY = ["parent-schedule"] as const;
const PARENT_SCHEDULE_LIVE_EVENTS = ["timetable:updated"] as const;
const PARENT_SCHEDULE_LIVE_QUERY_KEYS = [PARENT_SCHEDULE_QUERY_KEY] as const;

export function useParentSchedule() {
  useSchoolLiveUpdates(
    PARENT_SCHEDULE_LIVE_EVENTS,
    PARENT_SCHEDULE_LIVE_QUERY_KEYS,
  );

  return useQuery<ParentScheduleSlot[]>({
    queryKey: PARENT_SCHEDULE_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ParentScheduleSlot[];
      }>("/parent/schedule");
      return data.data ?? [];
    },
    staleTime: 10 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
