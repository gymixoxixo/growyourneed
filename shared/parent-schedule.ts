import type { AdminTimetableDay } from "./admin-timetable";

export interface ParentScheduleSlot {
  id: string;
  student_id: string;
  student_name: string | null;
  course_id: string | null;
  course_name: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  room: string | null;
  day_of_week: AdminTimetableDay;
  period: number;
  start_time: string;
  end_time: string;
  school_id: string;
  created_at: string;
}

export interface ParentScheduleListResponse {
  status: "success";
  data: ParentScheduleSlot[];
}
