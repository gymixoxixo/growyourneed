export const adminExamTypes = [
  "midterm",
  "final",
  "quiz",
  "practical",
  "mock",
] as const;

export const adminExamStatuses = [
  "scheduled",
  "ongoing",
  "completed",
  "cancelled",
  "postponed",
] as const;

export const adminExamResultStatuses = [
  "pending",
  "graded",
  "absent",
  "disqualified",
] as const;

export const adminExamResultPublishStatuses = [
  "draft",
  "published",
  "withheld",
] as const;

export const adminExamAttendeeStatuses = [
  "registered",
  "checked_in",
  "absent",
  "excused",
] as const;

export const adminReportCardStatuses = [
  "draft",
  "published",
  "archived",
] as const;

export type AdminExamType = (typeof adminExamTypes)[number];
export type AdminExamStatus = (typeof adminExamStatuses)[number];
export type AdminExamResultStatus =
  (typeof adminExamResultStatuses)[number];
export type AdminExamResultPublishStatus =
  (typeof adminExamResultPublishStatuses)[number];
export type AdminExamAttendeeStatus =
  (typeof adminExamAttendeeStatuses)[number];
export type AdminReportCardStatus =
  (typeof adminReportCardStatuses)[number];

export interface AdminExamSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminExam {
  id: string;
  title: string;
  course_id: string | null;
  course_name: string | null;
  exam_type: AdminExamType;
  date: string;
  start_time: string;
  end_time: string;
  room: string | null;
  max_marks: number;
  passing_marks: number;
  status: AdminExamStatus;
  instructions: string | null;
  invigilator_id: string | null;
  invigilator_name: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminExamResult {
  id: string;
  exam_id: string;
  student_id: string;
  marks_obtained: number | null;
  grade: string | null;
  remarks: string | null;
  status: AdminExamResultStatus;
  publish_status: AdminExamResultPublishStatus;
  published_at: string | null;
  school_id: string;
  student_name: string | null;
  exam_title: string | null;
  course_id: string | null;
  course_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminExamAttendee {
  id: string;
  exam_id: string;
  student_id: string;
  student_name: string | null;
  attendance_status: AdminExamAttendeeStatus;
  seat_number: string | null;
  room: string | null;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminExamFilters {
  course_id?: string;
  status?: AdminExamStatus;
  exam_type?: AdminExamType;
}

export interface AdminExamCreatePayload {
  title: string;
  course_id?: string;
  exam_type?: AdminExamType;
  date: string;
  start_time: string;
  end_time: string;
  room?: string;
  max_marks?: number;
  passing_marks?: number;
  instructions?: string;
  invigilator_id?: string;
  status?: AdminExamStatus;
}

export interface AdminExamUpdatePayload
  extends Partial<AdminExamCreatePayload> {
  id: string;
}

export interface AdminExamResultCreatePayload {
  student_id: string;
  marks_obtained: number;
  grade?: string;
  remarks?: string;
  status?: AdminExamResultStatus;
  publish_status?: AdminExamResultPublishStatus;
}

export interface AdminExamResultUpdatePayload
  extends Partial<AdminExamResultCreatePayload> {
  id: string;
}

export interface AdminExamAttendeesPayload {
  student_ids: string[];
}

export interface AdminReportCard {
  id: string;
  student_id: string;
  student_name: string | null;
  student_grade: string | null;
  term: string;
  academic_year: string;
  gpa: number | null;
  total_marks: number | null;
  percentage: number | null;
  rank: number | null;
  attendance_percentage: number | null;
  teacher_remarks: string | null;
  principal_remarks: string | null;
  status: AdminReportCardStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminReportCardFilters {
  student_id?: string;
  term?: string;
  academic_year?: string;
  status?: AdminReportCardStatus;
}

export interface AdminReportCardCreatePayload {
  student_id: string;
  term: string;
  academic_year: string;
  gpa?: number;
  total_marks?: number;
  percentage?: number;
  rank?: number;
  attendance_percentage?: number;
  remarks?: string;
  status?: AdminReportCardStatus;
}

export interface AdminReportCardUpdatePayload
  extends Partial<AdminReportCardCreatePayload> {
  id: string;
}

export interface AdminReportCardGeneratePayload {
  term: string;
  academic_year: string;
  student_ids?: string[];
}

export interface AdminReportCardGenerateResult {
  generated_count: number;
  ids: string[];
}

export interface AdminReportCardPdfDownloadRequest {
  id: string;
  student_id: string;
  student_name?: string | null;
  term: string;
}

export interface AdminReportCardPdfDownloadResult {
  filename: string;
}

export type AdminExamListResponse = AdminExamSuccessResponse<AdminExam[]>;
export type AdminExamResponse = AdminExamSuccessResponse<AdminExam>;
export type AdminExamDeleteResponse = AdminExamSuccessResponse<{ id: string }>;
export type AdminExamResultListResponse =
  AdminExamSuccessResponse<AdminExamResult[]>;
export type AdminExamResultResponse =
  AdminExamSuccessResponse<AdminExamResult>;
export type AdminExamAttendeeListResponse =
  AdminExamSuccessResponse<AdminExamAttendee[]>;
export type AdminExamAttendeesResponse =
  AdminExamSuccessResponse<AdminExamAttendeesPayload>;
export type AdminReportCardListResponse =
  AdminExamSuccessResponse<AdminReportCard[]>;
export type AdminReportCardResponse =
  AdminExamSuccessResponse<AdminReportCard>;
export type AdminReportCardDeleteResponse =
  AdminExamSuccessResponse<{ id: string }>;
export type AdminReportCardGenerateResponse =
  AdminExamSuccessResponse<AdminReportCardGenerateResult>;
