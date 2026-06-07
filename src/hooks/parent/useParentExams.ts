import { useQuery } from "@tanstack/react-query";
import {
  toParentExam,
  type ParentExam,
  type ParentExamResult,
  type ParentExamResultsListResponse,
  type ParentExamsListResponse,
  type ParentExamStatus,
  type ParentExamType,
} from "../../../shared/parent-exams";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export { getParentExamDurationMinutes, toParentExam } from "../../../shared/parent-exams";

export type {
  ParentExam,
  ParentExamResult,
  ParentExamResultsListResponse,
  ParentExamsListResponse,
  ParentExamStatus,
  ParentExamType,
};

export const PARENT_EXAMS_QUERY_KEY = ["parent-exams"] as const;
export const PARENT_EXAM_RESULTS_QUERY_KEY = [
  "parent-exam-results",
] as const;

const PARENT_EXAM_LIVE_EVENTS = [
  "exam:created",
  "exam:updated",
  "exam:deleted",
] as const;
const PARENT_EXAM_RESULT_LIVE_EVENTS = [
  "exam-result:created",
  "exam-result:updated",
  "exam-result:published",
  "exam-result:withheld",
] as const;
const PARENT_EXAM_LIVE_QUERY_KEYS = [PARENT_EXAMS_QUERY_KEY] as const;
const PARENT_EXAM_RESULT_LIVE_QUERY_KEYS = [
  PARENT_EXAM_RESULTS_QUERY_KEY,
] as const;

export function useParentExams() {
  useSchoolLiveUpdates(PARENT_EXAM_LIVE_EVENTS, PARENT_EXAM_LIVE_QUERY_KEYS);

  return useQuery<ParentExam[]>({
    queryKey: PARENT_EXAMS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ParentExamsListResponse>("/parent/exams");
      return data.data.map(toParentExam);
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useParentExamResults() {
  useSchoolLiveUpdates(
    PARENT_EXAM_RESULT_LIVE_EVENTS,
    PARENT_EXAM_RESULT_LIVE_QUERY_KEYS,
  );

  return useQuery<ParentExamResult[]>({
    queryKey: PARENT_EXAM_RESULTS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ParentExamResultsListResponse>(
          "/parent/exams/results",
        );
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
