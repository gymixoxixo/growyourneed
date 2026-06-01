import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export interface ParentEvent {
  id: string;
  title: string;
  description: string | null;
  event_type: string;
  start_date: string;
  end_date: string | null;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  organizer_id: string | null;
  target_audience: string;
  is_holiday: number;
  color: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const PARENT_EVENTS_QUERY_KEY = ["parent-events"] as const;
const PARENT_EVENT_LIVE_EVENTS = [
  "event:created",
  "event:updated",
  "event:deleted",
] as const;
const PARENT_EVENT_LIVE_QUERY_KEYS = [PARENT_EVENTS_QUERY_KEY] as const;

export function useParentEvents() {
  useSchoolLiveUpdates(PARENT_EVENT_LIVE_EVENTS, PARENT_EVENT_LIVE_QUERY_KEYS);

  return useQuery<ParentEvent[]>({
    queryKey: PARENT_EVENTS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ParentEvent[];
      }>("/parent/events");
      return data.data ?? [];
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
