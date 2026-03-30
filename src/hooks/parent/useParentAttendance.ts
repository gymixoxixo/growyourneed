import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface ParentChildAttendance {
  id: string;
  student_id: string;
  student_name: string | null;
  class_id: string | null;
  class_name: string | null;
  date: string;
  status: string;
  notes: string | null;
  school_id: string;
  created_at: string;
}

export interface ParentAttendanceSummary {
  total: number;
  present: number;
  absent: number;
  late: number;
  rate: number;
}

export function useParentAttendance() {
  return useQuery<{
    data: ParentChildAttendance[];
    summary: ParentAttendanceSummary;
  }>({
    queryKey: ["parent-attendance"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ParentChildAttendance[];
        summary: ParentAttendanceSummary;
      }>("/parent/attendance");
      return { data: data.data ?? [], summary: data.summary ?? { total: 0, present: 0, absent: 0, late: 0, rate: 0 } };
    },
    staleTime: 3 * 60 * 1000,
  });
}

