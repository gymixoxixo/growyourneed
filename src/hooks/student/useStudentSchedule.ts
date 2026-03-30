import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface TimetableSlot {
  id: string;
  course_id: string | null;
  course_name: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  room: string | null;
  day_of_week: string;
  period: number;
  start_time: string;
  end_time: string;
  school_id: string;
  created_at: string;
}

export function useStudentSchedule() {
  return useQuery<TimetableSlot[]>({
    queryKey: ["student-schedule"],
    queryFn: async () => {
      const { data } = await apiClient.get("/student/schedule");
      return (data.data ?? []) as TimetableSlot[];
    },
    staleTime: 10 * 60 * 1000,
  });
}
