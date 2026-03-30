import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface StudentAttendance {
  id: string;
  student_id: string;
  class_id: string | null;
  class_name: string | null;
  date: string;
  status: "present" | "absent" | "late" | "excused";
  notes: string | null;
  school_id: string;
  created_at: string;
}

export interface AttendanceSummary {
  total: number;
  present: number;
  absent: number;
  late: number;
  rate: number;
}

interface AttendanceResponse {
  data: StudentAttendance[];
  summary: AttendanceSummary;
}

export function useStudentAttendance() {
  return useQuery<AttendanceResponse>({
    queryKey: ["student-attendance"],
    queryFn: async () => {
      const { data } = await apiClient.get("/student/attendance");
      return {
        data: (data.data ?? []) as StudentAttendance[],
        summary: data.summary as AttendanceSummary,
      };
    },
    staleTime: 3 * 60 * 1000,
  });
}
