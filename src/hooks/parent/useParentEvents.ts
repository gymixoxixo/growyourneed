import { useQuery } from "@tanstack/react-query";
import type {
  ParentEvent,
  ParentEventListResponse,
  ParentEventTargetAudience,
} from "../../../shared/parent-events";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type {
  ParentEvent,
  ParentEventListResponse,
  ParentEventTargetAudience,
};

export const PARENT_EVENTS_QUERY_KEY = ["parent-events"] as const;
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
      const { data } =
        await apiClient.get<ParentEventListResponse>("/parent/events");
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
