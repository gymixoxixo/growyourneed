import type { AdminAssignmentStatus } from "./admin-assignments";
import { adminAssignmentStatuses } from "./admin-assignments";
import type {
  AdminExamResultPublishStatus,
  AdminExamResultStatus,
  AdminExamStatus,
  AdminExamType,
} from "./admin-exams";
import {
  adminExamResultPublishStatuses,
  adminExamResultStatuses,
  adminExamStatuses,
  adminExamTypes,
} from "./admin-exams";
import type { AdminGradePublishStatus } from "./admin-grades";
import { adminGradePublishStatuses } from "./admin-grades";
import type { StudentAttendanceStatus } from "./student-attendance";
import { studentAttendanceStatuses } from "./student-attendance";

export const teacherAssignmentStatuses = adminAssignmentStatuses;
export const teacherGradePublishStatuses = adminGradePublishStatuses;
export const teacherAttendanceStatuses = studentAttendanceStatuses;
export const teacherExamTypes = adminExamTypes;
export const teacherExamStatuses = adminExamStatuses;
export const teacherExamResultStatuses = adminExamResultStatuses;
export const teacherExamResultPublishStatuses = adminExamResultPublishStatuses;

export type TeacherAssignmentStatus = AdminAssignmentStatus;
export type TeacherGradePublishStatus = AdminGradePublishStatus;
export type TeacherAttendanceStatus = StudentAttendanceStatus;
export type TeacherExamType = AdminExamType;
export type TeacherExamStatus = AdminExamStatus;
export type TeacherExamResultStatus = AdminExamResultStatus;
export type TeacherExamResultPublishStatus = AdminExamResultPublishStatus;

export interface TeacherAssignmentRecord {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  max_score: number | null;
  status: TeacherAssignmentStatus;
  school_id: string;
  course_name: string | null;
  enrolled_student_count: number;
  submitted_count: number;
  pending_review_count: number;
  graded_count: number;
  returned_count: number;
  late_count: number;
  missing_submission_count: number;
  latest_submission_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TeacherGradeRecord {
  id: string;
  student_id: string;
  course_id: string;
  grade_category_id: string | null;
  grade: string;
  score: number | null;
  weight: number | null;
  semester: string | null;
  comments: string | null;
  publish_status: TeacherGradePublishStatus;
  published_at: string | null;
  finalized_at: string | null;
  school_id: string;
  student_name: string | null;
  course_name: string | null;
  category_name: string | null;
  category_weight: number | null;
  created_at: string;
  updated_at: string;
}

export interface TeacherExamRecord {
  id: string;
  title: string;
  course_id: string | null;
  course_name: string | null;
  exam_type: TeacherExamType;
  date: string;
  start_time: string;
  end_time: string;
  room: string | null;
  max_marks: number;
  passing_marks: number;
  status: TeacherExamStatus;
  instructions: string | null;
  invigilator_id: string | null;
  invigilator_name: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface TeacherExamResultRecord {
  id: string;
  exam_id: string;
  student_id: string;
  marks_obtained: number | null;
  grade: string | null;
  remarks: string | null;
  status: TeacherExamResultStatus;
  publish_status: TeacherExamResultPublishStatus;
  published_at: string | null;
  school_id: string;
  student_name: string | null;
  exam_title: string | null;
  course_id: string | null;
  course_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface TeacherAttendanceRecord {
  id: string;
  student_id: string;
  student_name: string | null;
  date: string;
  status: TeacherAttendanceStatus;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface TeacherInstructionSnapshot {
  assignments: TeacherAssignmentRecord[];
  grades: TeacherGradeRecord[];
  exams: TeacherExamRecord[];
  examResults: TeacherExamResultRecord[];
  attendanceRecords: TeacherAttendanceRecord[];
}
