import { useQuery } from "@tanstack/react-query";
import type {
  TeacherHealthFilters,
  TeacherHealthRecord,
  TeacherHealthResponse,
} from "../../../shared/teacher-health";
import apiClient from "../../lib/api-client";
import {
  HEALTH_LIVE_REFETCH_INTERVAL_MS,
  useHealthLiveUpdates,
} from "../health-live";

export type {
  TeacherHealthFilters,
  TeacherHealthRecord,
  TeacherHealthResponse,
};

export const TEACHER_HEALTH_QUERY_KEY = ["teacher-health"] as const;
const TEACHER_HEALTH_LIVE_QUERY_KEYS = [TEACHER_HEALTH_QUERY_KEY] as const;

export function useTeacherHealth(filters?: TeacherHealthFilters) {
  useHealthLiveUpdates(TEACHER_HEALTH_LIVE_QUERY_KEYS);

  return useQuery<TeacherHealthRecord[]>({
    queryKey: [...TEACHER_HEALTH_QUERY_KEY, filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.student_id) params.set("student_id", filters.student_id);
      const query = params.toString();
      const { data } = await apiClient.get<TeacherHealthResponse>(
        `/teacher/health${query ? `?${query}` : ""}`,
      );
      return data.data;
    },
    refetchInterval: HEALTH_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
