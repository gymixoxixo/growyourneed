export interface AdminCourseScheduleSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminCourseScheduleDeleteResult {
  id: string;
}

export const adminCourseStatuses = ["active", "inactive", "archived"] as const;

export type AdminCourseStatus = (typeof adminCourseStatuses)[number];

export const adminCourseNameMaxLength = 160;
export const adminCourseCodeMaxLength = 80;
export const adminCourseDescriptionMaxLength = 1000;
export const adminCourseSearchMaxLength = 120;
export const adminCourseMaxCredits = 50;

export const adminScheduleDays = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export type AdminScheduleDay = (typeof adminScheduleDays)[number];

export const adminScheduleRoomMaxLength = 120;

export interface AdminCourse {
  id: string;
  name: string;
  code: string;
  teacher_id: string | null;
  teacher_name: string | null;
  description: string | null;
  credits: number;
  department?: string | null;
  status: AdminCourseStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminCourseFilters {
  status?: AdminCourseStatus;
  search?: string;
}

export interface AdminCourseCreatePayload {
  name: string;
  code: string;
  teacher_id?: string;
  description?: string;
  credits?: number;
  status?: AdminCourseStatus;
}

export interface AdminCourseUpdatePayload
  extends Partial<AdminCourseCreatePayload> {
  id: string;
}

export interface AdminScheduleEntry {
  id: string;
  course_id: string | null;
  teacher_id: string | null;
  room: string | null;
  day_of_week: AdminScheduleDay;
  start_time: string;
  end_time: string;
  school_id: string;
  created_at: string;
  updated_at: string;
  course_name: string | null;
  teacher_name: string | null;
}

export interface AdminScheduleFilters {
  day_of_week?: AdminScheduleDay;
  teacher_id?: string;
  course_id?: string;
  room?: string;
}

export interface AdminScheduleCreatePayload {
  course_id?: string;
  teacher_id?: string;
  room?: string;
  day_of_week: AdminScheduleDay;
  start_time: string;
  end_time: string;
}

export interface AdminScheduleUpdatePayload
  extends Partial<AdminScheduleCreatePayload> {
  id: string;
}

export type AdminCourseListResponse =
  AdminCourseScheduleSuccessResponse<AdminCourse[]>;
export type AdminCourseResponse =
  AdminCourseScheduleSuccessResponse<AdminCourse>;
export type AdminCourseDeleteResponse =
  AdminCourseScheduleSuccessResponse<AdminCourseScheduleDeleteResult>;

export type AdminScheduleListResponse =
  AdminCourseScheduleSuccessResponse<AdminScheduleEntry[]>;
export type AdminScheduleResponse =
  AdminCourseScheduleSuccessResponse<AdminScheduleEntry>;
export type AdminScheduleDeleteResponse =
  AdminCourseScheduleSuccessResponse<AdminCourseScheduleDeleteResult>;
