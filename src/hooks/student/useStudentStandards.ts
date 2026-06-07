import { useQuery } from "@tanstack/react-query";
import type {
  StudentStandardMastery,
  StudentStandardMasteryLevel,
  StudentStandardsListResponse,
} from "../../../shared/student-standards";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type {
  StudentStandardMastery,
  StudentStandardMasteryLevel,
  StudentStandardsListResponse,
};

export const STUDENT_STANDARDS_QUERY_KEY = ["student-standards"] as const;

const STUDENT_STANDARDS_LIVE_EVENTS = [
  "grade:created",
  "grade:updated",
  "grade:deleted",
  "grade:published",
  "grade:finalized",
  "grade:reopened",
] as const;

const STUDENT_STANDARDS_LIVE_QUERY_KEYS = [
  STUDENT_STANDARDS_QUERY_KEY,
] as const;

export function useStudentStandards() {
  useSchoolLiveUpdates(
    STUDENT_STANDARDS_LIVE_EVENTS,
    STUDENT_STANDARDS_LIVE_QUERY_KEYS,
  );

  return useQuery<StudentStandardMastery[]>({
    queryKey: STUDENT_STANDARDS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<StudentStandardsListResponse>(
        "/student/standards",
      );
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
