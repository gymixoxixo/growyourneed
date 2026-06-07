import { useQuery } from "@tanstack/react-query";
import type {
  StudentHealthRecord,
  StudentHealthResponse,
} from "../../../shared/student-health";
import apiClient from "../../lib/api-client";
import {
  HEALTH_LIVE_REFETCH_INTERVAL_MS,
  useHealthLiveUpdates,
} from "../health-live";

export type { StudentHealthRecord, StudentHealthResponse };

export const STUDENT_HEALTH_QUERY_KEY = ["student-health"] as const;
const STUDENT_HEALTH_LIVE_QUERY_KEYS = [STUDENT_HEALTH_QUERY_KEY] as const;

export function useStudentHealth() {
  useHealthLiveUpdates(STUDENT_HEALTH_LIVE_QUERY_KEYS);

  return useQuery<StudentHealthRecord | null>({
    queryKey: STUDENT_HEALTH_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<StudentHealthResponse>("/student/health");
      return data.data;
    },
    refetchInterval: HEALTH_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
