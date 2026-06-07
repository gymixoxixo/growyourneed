import { useQuery } from "@tanstack/react-query";
import type {
  ParentScheduleListResponse,
  ParentScheduleSlot,
} from "../../../shared/parent-schedule";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type { ParentScheduleListResponse, ParentScheduleSlot };

export const PARENT_SCHEDULE_QUERY_KEY = ["parent-schedule"] as const;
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
      const { data } =
        await apiClient.get<ParentScheduleListResponse>("/parent/schedule");
      return data.data;
    },
    staleTime: 10 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
