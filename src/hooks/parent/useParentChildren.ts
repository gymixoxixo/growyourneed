import { useQuery } from "@tanstack/react-query";
import type {
  ParentChild,
  ParentChildrenListResponse,
} from "../../../shared/parent-children";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type { ParentChild, ParentChildrenListResponse };

export const PARENT_CHILDREN_QUERY_KEY = ["parent-children"] as const;

const PARENT_CHILDREN_LIVE_EVENTS = [
  "student:created",
  "student:updated",
  "student:deleted",
  "student-id-card:created",
  "student-id-card:updated",
  "student-id-card:deleted",
  "academic-year:created",
  "academic-year:updated",
  "academic-year:deleted",
  "academic-year:rollover",
] as const;

const PARENT_CHILDREN_LIVE_QUERY_KEYS = [PARENT_CHILDREN_QUERY_KEY] as const;

export function useParentChildren() {
  useSchoolLiveUpdates(
    PARENT_CHILDREN_LIVE_EVENTS,
    PARENT_CHILDREN_LIVE_QUERY_KEYS,
  );

  return useQuery<ParentChild[]>({
    queryKey: PARENT_CHILDREN_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ParentChildrenListResponse>("/parent/children");
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
