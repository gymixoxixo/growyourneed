import { useQuery } from "@tanstack/react-query";
import type {
  StudentScheduleListResponse,
  StudentTimetableSlot,
} from "../../../shared/student-schedule";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type {
  StudentScheduleListResponse,
  StudentScheduleDay,
  StudentTimetableSlot,
} from "../../../shared/student-schedule";
export { studentScheduleDays } from "../../../shared/student-schedule";

export const STUDENT_SCHEDULE_QUERY_KEY = ["student-schedule"] as const;

const STUDENT_SCHEDULE_LIVE_EVENTS = ["timetable:updated"] as const;
const STUDENT_SCHEDULE_LIVE_QUERY_KEYS = [STUDENT_SCHEDULE_QUERY_KEY] as const;

export function useStudentSchedule() {
  useSchoolLiveUpdates(
    STUDENT_SCHEDULE_LIVE_EVENTS,
    STUDENT_SCHEDULE_LIVE_QUERY_KEYS,
  );

  return useQuery<StudentTimetableSlot[]>({
    queryKey: STUDENT_SCHEDULE_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<StudentScheduleListResponse>("/student/schedule");
      return data.data;
    },
    staleTime: 10 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
