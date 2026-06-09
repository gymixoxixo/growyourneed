import { useQuery } from "@tanstack/react-query";
import {
  getParentAssignmentTaskStatus,
  isParentAssignmentCompleted,
  type ParentAssignmentSubmissionStatus,
  type ParentAssignmentsListResponse,
  type ParentAssignmentTaskStatus,
  type ParentChildAssignment,
  type ParentVisibleAssignmentStatus,
} from "../../../shared/parent-assignments";
import apiClient from "../../lib/api-client";
import { SCHOOL_LIVE_REFETCH_INTERVAL_MS, useSchoolLiveUpdates } from "../school-live";

export type {
  ParentAssignmentSubmissionStatus,
  ParentAssignmentsListResponse,
  ParentAssignmentTaskStatus,
  ParentChildAssignment,
  ParentVisibleAssignmentStatus,
};
export { getParentAssignmentTaskStatus, isParentAssignmentCompleted };

export const PARENT_ASSIGNMENTS_QUERY_KEY = ["parent-assignments"] as const;
const PARENT_ASSIGNMENT_LIVE_EVENTS = [
  "assignment:created",
  "assignment:updated",
  "assignment:deleted",
  "submission:created",
  "submission:graded",
] as const;
const PARENT_ASSIGNMENT_LIVE_QUERY_KEYS = [PARENT_ASSIGNMENTS_QUERY_KEY] as const;

export function useParentAssignments() {
  useSchoolLiveUpdates(PARENT_ASSIGNMENT_LIVE_EVENTS, PARENT_ASSIGNMENT_LIVE_QUERY_KEYS);

  return useQuery<ParentChildAssignment[]>({
    queryKey: PARENT_ASSIGNMENTS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<ParentAssignmentsListResponse>("/parent/assignments");
      return data.data;
    },
    staleTime: 3 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
