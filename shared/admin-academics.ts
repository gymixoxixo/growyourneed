import type { AdminAttendanceStatus } from "./admin-attendance";
import type { AdminCourseStatus } from "./admin-course-schedule";
import type { AdminGradePublishStatus } from "./admin-grades";

export interface AdminAcademicsSuccessResponse<T> {
  status: "success";
  data: T;
}

export const adminEnrollmentStatuses = [
  "active",
  "completed",
  "dropped",
  "suspended",
] as const;

export type AdminEnrollmentStatus = (typeof adminEnrollmentStatuses)[number];

export interface AdminAcademicCourseOverview {
  id: string;
  name: string;
  code: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  description: string | null;
  credits: number;
  status: AdminCourseStatus;
  school_id: string;
  enrolled_count: number;
  created_at: string;
  updated_at: string;
}

export interface AdminAcademicGradeDistribution {
  course_id: string;
  course_name: string | null;
  average_grade: number | null;
  total_grades: number;
}

export interface AdminAcademicAttendanceSummary {
  status: AdminAttendanceStatus;
  count: number;
}

export interface AdminAcademicOverview {
  courses: AdminAcademicCourseOverview[];
  grade_distribution: AdminAcademicGradeDistribution[];
  attendance_summary: AdminAcademicAttendanceSummary[];
}

export interface AdminAcademicEnrollmentRecord {
  id: string;
  student_id: string;
  course_id: string;
  enrollment_date: string;
  status: AdminEnrollmentStatus;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
  course_name: string | null;
}

export interface AdminAcademicGradeRecord {
  id: string;
  student_id: string;
  course_id: string;
  grade_category_id: string | null;
  grade: string;
  score: number | null;
  weight: number | null;
  semester: string | null;
  comments: string | null;
  publish_status: AdminGradePublishStatus;
  published_at: string | null;
  finalized_at: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
  course_name: string | null;
}

export interface AdminAcademicStudentAttendanceSummary {
  status: AdminAttendanceStatus;
  count: number;
}

export interface AdminStudentAcademicRecord {
  enrollments: AdminAcademicEnrollmentRecord[];
  grades: AdminAcademicGradeRecord[];
  attendance: AdminAcademicStudentAttendanceSummary[];
}

export type AdminAcademicOverviewResponse =
  AdminAcademicsSuccessResponse<AdminAcademicOverview>;

export type AdminStudentAcademicRecordResponse =
  AdminAcademicsSuccessResponse<AdminStudentAcademicRecord>;
