import { useQuery } from "@tanstack/react-query";
import type {
  ParentBehaviorListResponse,
  ParentBehaviorRecord,
  ParentBehaviorSummary,
} from "../../../shared/parent-behavior";
import apiClient from "../../lib/api-client";

export type {
  ParentBehaviorListResponse,
  ParentBehaviorRecord,
  ParentBehaviorSummary,
};

export const PARENT_BEHAVIOR_QUERY_KEY = ["parent-behavior"] as const;

export function useParentBehavior() {
  return useQuery<{
    data: ParentBehaviorRecord[];
    summary: ParentBehaviorSummary;
  }>({
    queryKey: PARENT_BEHAVIOR_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ParentBehaviorListResponse>("/parent/behavior");
      return {
        data: data.data,
        summary: data.summary,
      };
    },
    staleTime: 5 * 60 * 1000,
  });
}
