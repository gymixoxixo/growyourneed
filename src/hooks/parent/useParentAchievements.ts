import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export interface ParentCertificate {
  id: string;
  student_id: string;
  student_name: string | null;
  title: string;
  type: string;
  issue_date: string;
  expiry_date: string | null;
  status: string;
  school_id: string;
  created_at: string;
}

export interface ParentBadgeAward {
  id: string;
  badge_id: string;
  student_id: string;
  student_name: string | null;
  badge_name: string;
  note: string | null;
  school_id: string;
  created_at: string;
}

export interface ParentAchievements {
  certificates: ParentCertificate[];
  badges: ParentBadgeAward[];
}

const EMPTY_ACHIEVEMENTS: ParentAchievements = {
  certificates: [],
  badges: [],
};

const PARENT_ACHIEVEMENTS_QUERY_KEY = ["parent-achievements"] as const;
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
      const { data } = await apiClient.get<{
        status: string;
        data: ParentAchievements;
      }>("/parent/achievements");
      return data.data ?? EMPTY_ACHIEVEMENTS;
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
