import type { StudentScheduleDay } from "./student-schedule";

export const studentTodayDeadlineTypes = ["assignment", "exam"] as const;

export type StudentTodayDeadlineType =
  (typeof studentTodayDeadlineTypes)[number];

export interface StudentTodayProfile {
  student_id: string;
  name: string;
  grade: string | null;
  school_id: string;
}

export interface StudentTodaySummary {
  pending_assignments: number;
  overdue_assignments: number;
  unread_messages: number;
  today_classes: number;
  upcoming_exams_30d: number;
  average_score: number | null;
  attendance_rate: number;
}

export interface StudentTodayClass {
  id: string;
  course_id: string | null;
  course_name: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  room: string | null;
  day_of_week: StudentScheduleDay;
  period: number;
  start_time: string;
  end_time: string;
}

export interface StudentTodayDeadline {
  id: string;
  type: StudentTodayDeadlineType;
  title: string;
  course_name: string | null;
  due_at: string;
  days_left: number;
}

export interface StudentTodayDashboard {
  generated_at: string;
  profile: StudentTodayProfile | null;
  summary: StudentTodaySummary;
  today_classes: StudentTodayClass[];
  upcoming_deadlines: StudentTodayDeadline[];
}

export interface StudentTodayResponse {
  status: "success";
  data: StudentTodayDashboard;
}
