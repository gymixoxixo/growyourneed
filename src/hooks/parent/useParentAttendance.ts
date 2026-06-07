import { useQuery } from "@tanstack/react-query";
import type {
  ParentAttendanceFilters,
  ParentAttendanceListResponse,
  ParentAttendanceSummary,
  ParentChildAttendance,
} from "../../../shared/parent-attendance";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type {
  ParentAttendanceFilters,
  ParentAttendanceListResponse,
  ParentAttendanceSummary,
  ParentChildAttendance,
};

export const PARENT_ATTENDANCE_QUERY_KEY = ["parent-attendance"] as const;

const ATTENDANCE_LIVE_EVENTS = ["attendance:update"] as const;
const PARENT_ATTENDANCE_LIVE_QUERY_KEYS = [PARENT_ATTENDANCE_QUERY_KEY] as const;

const EMPTY_PARENT_ATTENDANCE_SUMMARY: ParentAttendanceSummary = {
  total: 0,
  present: 0,
  absent: 0,
  late: 0,
  rate: 100,
};

function normalizeParentAttendanceFilters(
  filters?: ParentAttendanceFilters,
): ParentAttendanceFilters {
  return {
    date: filters?.date,
    date_from: filters?.date_from,
    date_to: filters?.date_to,
    status: filters?.status,
  };
}

export function useParentAttendance(filters?: ParentAttendanceFilters) {
  const normalizedFilters = normalizeParentAttendanceFilters(filters);

  useSchoolLiveUpdates(
    ATTENDANCE_LIVE_EVENTS,
    PARENT_ATTENDANCE_LIVE_QUERY_KEYS,
  );

  return useQuery<{
    data: ParentChildAttendance[];
    summary: ParentAttendanceSummary;
  }>({
    queryKey: [
      ...PARENT_ATTENDANCE_QUERY_KEY,
      normalizedFilters.date ?? null,
      normalizedFilters.date_from ?? null,
      normalizedFilters.date_to ?? null,
      normalizedFilters.status ?? null,
    ],
    queryFn: async () => {
      const { data } = await apiClient.get<ParentAttendanceListResponse>(
        "/parent/attendance",
        {
          params: normalizedFilters,
        },
      );
      return {
        data: data.data,
        summary: data.summary ?? EMPTY_PARENT_ATTENDANCE_SUMMARY,
      };
    },
    staleTime: 3 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
