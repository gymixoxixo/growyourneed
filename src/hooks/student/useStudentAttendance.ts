import { useQuery } from "@tanstack/react-query";
import type {
  StudentAttendanceFilters,
  StudentAttendanceListResponse,
  StudentAttendanceRecord,
  StudentAttendanceSummary,
} from "../../../shared/student-attendance";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type {
  StudentAttendanceFilters,
  StudentAttendanceListResponse,
  StudentAttendanceRecord,
  StudentAttendanceStatus,
  StudentAttendanceSummary,
} from "../../../shared/student-attendance";

export const STUDENT_ATTENDANCE_QUERY_KEY = ["student-attendance"] as const;

const STUDENT_ATTENDANCE_LIVE_EVENTS = ["attendance:update"] as const;
const STUDENT_ATTENDANCE_LIVE_QUERY_KEYS = [
  STUDENT_ATTENDANCE_QUERY_KEY,
] as const;

function normalizeAttendanceFilters(
  filters?: StudentAttendanceFilters,
): StudentAttendanceFilters {
  return {
    date: filters?.date,
    date_from: filters?.date_from,
    date_to: filters?.date_to,
    status: filters?.status,
  };
}

export function useStudentAttendance(filters?: StudentAttendanceFilters) {
  const normalizedFilters = normalizeAttendanceFilters(filters);

  useSchoolLiveUpdates(
    STUDENT_ATTENDANCE_LIVE_EVENTS,
    STUDENT_ATTENDANCE_LIVE_QUERY_KEYS,
  );

  return useQuery<{
    data: StudentAttendanceRecord[];
    summary: StudentAttendanceSummary;
  }>({
    queryKey: [
      ...STUDENT_ATTENDANCE_QUERY_KEY,
      normalizedFilters.date ?? null,
      normalizedFilters.date_from ?? null,
      normalizedFilters.date_to ?? null,
      normalizedFilters.status ?? null,
    ],
    queryFn: async () => {
      const { data } = await apiClient.get<StudentAttendanceListResponse>(
        "/student/attendance",
        {
          params: normalizedFilters,
        },
      );
      return {
        data: data.data,
        summary: data.summary,
      };
    },
    staleTime: 3 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
