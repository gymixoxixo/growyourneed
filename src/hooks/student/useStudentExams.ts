import { useQuery } from "@tanstack/react-query";
import type {
  StudentExam,
  StudentExamListResponse,
  StudentExamResult,
  StudentExamResultListResponse,
} from "../../../shared/student-exams";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type {
  StudentExam,
  StudentExamListResponse,
  StudentExamResult,
  StudentExamResultListResponse,
  StudentExamResultStatus,
  StudentExamStatus,
  StudentExamType,
} from "../../../shared/student-exams";

export const STUDENT_EXAMS_QUERY_KEY = ["student-exams"] as const;
export const STUDENT_EXAM_RESULTS_QUERY_KEY = [
  "student-exam-results",
] as const;

export const STUDENT_EXAM_LIVE_EVENTS = [
  "exam:created",
  "exam:updated",
  "exam:deleted",
  "exam-attendees:updated",
] as const;

export const STUDENT_EXAM_RESULT_LIVE_EVENTS = [
  "exam-result:created",
  "exam-result:updated",
  "exam-result:published",
  "exam-result:withheld",
] as const;

const STUDENT_EXAM_LIVE_QUERY_KEYS = [STUDENT_EXAMS_QUERY_KEY] as const;

const STUDENT_EXAM_RESULT_LIVE_QUERY_KEYS = [
  STUDENT_EXAM_RESULTS_QUERY_KEY,
] as const;

export function useStudentExams() {
  useSchoolLiveUpdates(STUDENT_EXAM_LIVE_EVENTS, STUDENT_EXAM_LIVE_QUERY_KEYS);

  return useQuery<StudentExam[]>({
    queryKey: STUDENT_EXAMS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<StudentExamListResponse>("/student/exams");
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useStudentExamResults() {
  useSchoolLiveUpdates(
    STUDENT_EXAM_RESULT_LIVE_EVENTS,
    STUDENT_EXAM_RESULT_LIVE_QUERY_KEYS,
  );

  return useQuery<StudentExamResult[]>({
    queryKey: STUDENT_EXAM_RESULTS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<StudentExamResultListResponse>(
          "/student/exams/results",
        );
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
