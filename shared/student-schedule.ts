export const studentScheduleDays = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export type StudentScheduleDay = (typeof studentScheduleDays)[number];

export interface StudentTimetableSlot {
  id: string;
  course_id: string;
  course_name: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  room: string | null;
  day_of_week: StudentScheduleDay;
  period: number;
  start_time: string;
  end_time: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentScheduleListResponse {
  status: "success";
  data: StudentTimetableSlot[];
}
