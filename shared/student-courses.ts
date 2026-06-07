export const studentCourseStatuses = ["active", "inactive", "archived"] as const;
export const studentCourseEnrollmentStatuses = [
  "active",
  "completed",
  "dropped",
  "suspended",
] as const;

export type StudentCourseStatus = (typeof studentCourseStatuses)[number];
export type StudentCourseEnrollmentStatus =
  (typeof studentCourseEnrollmentStatuses)[number];

export interface StudentCourse {
  id: string;
  name: string;
  code: string | null;
  teacher_id: string | null;
  teacher_name: string | null;
  description: string | null;
  credits: number;
  status: StudentCourseStatus;
  school_id: string;
  enrollment_status: StudentCourseEnrollmentStatus;
  created_at: string;
  updated_at: string;
}

export interface StudentCourseListResponse {
  status: "success";
  data: StudentCourse[];
}
