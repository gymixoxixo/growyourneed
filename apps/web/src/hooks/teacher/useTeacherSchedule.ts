import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface TimetableSlot {
  id: string;
  course_id: string | null;
  teacher_id: string | null;
  room: string | null;
  day_of_week: string;
  period: number;
  start_time: string;
  end_time: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export type DaySlots = Record<string, TimetableSlot[]>;

export function useTeacherTimetable() {
  return useQuery<TimetableSlot[]>({
    queryKey: ["teacher-timetable"],
    queryFn: async () => {
      const { data } = await apiClient.get(`/teacher/schedule`);
      return data.data as TimetableSlot[];
    },
  });
}

export function useTeacherTimetableGrid() {
  return useQuery<TimetableSlot[]>({
    queryKey: ["teacher-timetable-grid"],
    queryFn: async () => {
      const { data } = await apiClient.get(`/teacher/schedule/week`);
      return data.data as TimetableSlot[];
    },
  });
}

/**
 * Derived: group teacher's timetable slots by day_of_week.
 * Returns an object like { Monday: [...], Tuesday: [...] }.
 */
export function useTeacherWeekSchedule(): {
  schedule: DaySlots;
  isLoading: boolean;
  isError: boolean;
} {
  const query = useTeacherTimetable();
  const slots = query.data ?? [];

  const schedule = slots.reduce<DaySlots>((acc, slot) => {
    const day = slot.day_of_week;
    if (!acc[day]) acc[day] = [];
    acc[day].push(slot);
    return acc;
  }, {});

  // Sort each day's slots by period
  for (const day of Object.keys(schedule)) {
    schedule[day].sort((a, b) => a.period - b.period);
  }

  return { schedule, isLoading: query.isLoading, isError: query.isError };
}
