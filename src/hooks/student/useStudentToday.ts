import { useQuery } from "@tanstack/react-query";
import type {
  StudentTodayDashboard,
  StudentTodayResponse,
} from "../../../shared/student-today";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type {
  StudentTodayClass,
  StudentTodayDashboard,
  StudentTodayDeadline,
  StudentTodayProfile,
  StudentTodayResponse,
  StudentTodaySummary,
} from "../../../shared/student-today";

export const STUDENT_TODAY_QUERY_KEY = ["student-today"] as const;

export const STUDENT_TODAY_LIVE_EVENTS = [
  "assignment:created",
  "assignment:updated",
  "assignment:deleted",
  "submission:created",
  "submission:graded",
  "exam:created",
  "exam:updated",
  "exam:deleted",
  "exam-attendees:updated",
  "grade:created",
  "grade:updated",
  "grade:published",
  "grade:finalized",
  "grade:reopened",
  "grade:deleted",
  "attendance:update",
  "timetable:updated",
  "message.created",
  "message:new",
  "message.read",
] as const;

const STUDENT_TODAY_LIVE_QUERY_KEYS = [STUDENT_TODAY_QUERY_KEY] as const;

export function useStudentToday() {
  useSchoolLiveUpdates(
    STUDENT_TODAY_LIVE_EVENTS,
    STUDENT_TODAY_LIVE_QUERY_KEYS,
  );

  return useQuery<StudentTodayDashboard>({
    queryKey: STUDENT_TODAY_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<StudentTodayResponse>("/student/today");
      return data.data;
    },
    staleTime: 2 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
