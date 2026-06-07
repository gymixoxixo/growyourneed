import { useQuery } from "@tanstack/react-query";
import type {
  ParentChildGrade,
  ParentGradesListResponse,
} from "../../../shared/parent-grades";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type {
  ParentChildGrade,
  ParentGradePublishStatus,
  ParentGradesListResponse,
} from "../../../shared/parent-grades";

export const PARENT_GRADES_QUERY_KEY = ["parent-grades"] as const;

const GRADES_LIVE_EVENTS = [
  "grade:created",
  "grade:updated",
  "grade:deleted",
  "grade:published",
  "grade:finalized",
  "grade:reopened",
] as const;
const PARENT_GRADES_LIVE_QUERY_KEYS = [PARENT_GRADES_QUERY_KEY] as const;

export function useParentGrades() {
  useSchoolLiveUpdates(GRADES_LIVE_EVENTS, PARENT_GRADES_LIVE_QUERY_KEYS);

  return useQuery<ParentChildGrade[]>({
    queryKey: PARENT_GRADES_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ParentGradesListResponse>("/parent/grades");
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
