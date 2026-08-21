import type { AdminTimetableDay } from "./admin-timetable";

export interface TeacherClassRow {
  id: string;
  course_id: string;
  room: string | null;
  schedule: string | null;
  capacity: number;
  school_id: string;
  created_at: string;
  updated_at: string;
  course_name: string | null;
  course_code: string | null;
  course_description: string | null;
  teacher_id: string | null;
}

export interface TeacherClassStudentRow {
  id: string;
  name: string;
  email: string | null;
  grade: string | null;
  status: string;
  school_id: string;
  course_id: string;
  course_name: string | null;
}

export interface TeacherScheduleSlot {
  id: string;
  course_id: string;
  course_name: string | null;
  course_code: string | null;
  teacher_id: string;
  room: string | null;
  day_of_week: AdminTimetableDay;
  period: number | null;
  start_time: string | null;
  end_time: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export type TeacherWeekSchedule = Partial<Record<AdminTimetableDay, TeacherScheduleSlot[]>>;

export interface TeacherClassListResponse {
  status: "success";
  results: number;
  data: TeacherClassRow[];
}

export interface TeacherClassResponse {
  status: "success";
  data: TeacherClassRow;
}

export interface TeacherClassStudentsResponse {
  status: "success";
  results: number;
  data: TeacherClassStudentRow[];
}

export interface TeacherScheduleListResponse {
  status: "success";
  results: number;
  data: TeacherScheduleSlot[];
}

export interface TeacherWeekScheduleResponse {
  status: "success";
  data: TeacherWeekSchedule;
}
