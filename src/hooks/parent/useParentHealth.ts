import { useQuery } from "@tanstack/react-query";
import type {
  ParentHealthListResponse,
  ParentHealthRecord,
} from "../../../shared/parent-health";
import apiClient from "../../lib/api-client";
import {
  HEALTH_LIVE_REFETCH_INTERVAL_MS,
  useHealthLiveUpdates,
} from "../health-live";

export type { ParentHealthListResponse, ParentHealthRecord };

export const PARENT_HEALTH_QUERY_KEY = ["parent-health"] as const;
const PARENT_HEALTH_LIVE_QUERY_KEYS = [PARENT_HEALTH_QUERY_KEY] as const;

export function useParentHealth() {
  useHealthLiveUpdates(PARENT_HEALTH_LIVE_QUERY_KEYS);

  return useQuery<ParentHealthRecord[]>({
    queryKey: PARENT_HEALTH_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ParentHealthListResponse>("/parent/health");
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: HEALTH_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
