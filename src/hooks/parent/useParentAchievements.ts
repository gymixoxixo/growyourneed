import { useQuery } from "@tanstack/react-query";
import type {
  ParentAchievements,
  ParentAchievementsResponse,
  ParentBadgeAward,
  ParentCertificate,
} from "../../../shared/parent-achievements";
import { EMPTY_PARENT_ACHIEVEMENTS } from "../../../shared/parent-achievements";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type {
  ParentAchievements,
  ParentAchievementsResponse,
  ParentBadgeAward,
  ParentCertificate,
};

export const PARENT_ACHIEVEMENTS_QUERY_KEY = [
  "parent-achievements",
] as const;
const PARENT_ACHIEVEMENT_LIVE_EVENTS = [
  "certificate:created",
  "certificate:updated",
  "certificate:deleted",
  "badge:updated",
  "badge:deleted",
  "badge-award:created",
  "badge-award:deleted",
] as const;
const PARENT_ACHIEVEMENT_LIVE_QUERY_KEYS = [
  PARENT_ACHIEVEMENTS_QUERY_KEY,
] as const;

export function useParentAchievements() {
  useSchoolLiveUpdates(
    PARENT_ACHIEVEMENT_LIVE_EVENTS,
    PARENT_ACHIEVEMENT_LIVE_QUERY_KEYS,
  );

  return useQuery<ParentAchievements>({
    queryKey: PARENT_ACHIEVEMENTS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ParentAchievementsResponse>(
          "/parent/achievements",
        );
      return data.data;
    },
    initialData: EMPTY_PARENT_ACHIEVEMENTS,
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
