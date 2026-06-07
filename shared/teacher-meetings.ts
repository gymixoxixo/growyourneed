export const teacherMeetingTypes = ["video", "in-person", "phone"] as const;
export const teacherMeetingStatuses = [
  "scheduled",
  "completed",
  "cancelled",
] as const;
export const teacherOfficeHourDays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export const teacherMeetingTitleMaxLength = 160;
export const teacherMeetingPersonMaxLength = 160;
export const teacherMeetingLocationMaxLength = 180;
export const teacherMeetingVideoLinkMaxLength = 500;
export const teacherMeetingNotesMaxLength = 2000;
export const teacherMeetingMinDurationMinutes = 5;
export const teacherMeetingMaxDurationMinutes = 480;

export type TeacherMeetingType = (typeof teacherMeetingTypes)[number];
export type TeacherMeetingStatus = (typeof teacherMeetingStatuses)[number];
export type TeacherOfficeHourDay = (typeof teacherOfficeHourDays)[number];

export interface TeacherMeeting {
  id: string;
  title: string;
  with_name: string | null;
  meeting_type: TeacherMeetingType;
  meeting_date: string | null;
  start_time: string | null;
  duration_minutes: number | null;
  location: string | null;
  video_link: string | null;
  notes: string | null;
  teacher_id: string;
  status: TeacherMeetingStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface CreateTeacherMeetingPayload {
  title: string;
  with_name?: string;
  meeting_type?: TeacherMeetingType;
  meeting_date?: string;
  start_time?: string;
  duration_minutes?: number;
  location?: string;
  video_link?: string;
  notes?: string;
}

export interface UpdateTeacherMeetingPayload
  extends Partial<CreateTeacherMeetingPayload> {
  status?: TeacherMeetingStatus;
}

export interface TeacherMeetingListFilters {
  status?: TeacherMeetingStatus;
  upcoming?: boolean;
}

export interface TeacherOfficeHourSlot {
  id?: string;
  teacher_id?: string;
  day_of_week: TeacherOfficeHourDay;
  start_time: string;
  end_time: string;
  location: string | null;
  enabled: boolean;
  school_id?: string;
  created_at?: string;
  updated_at?: string;
}

export interface SaveTeacherOfficeHourSlotPayload {
  day_of_week: TeacherOfficeHourDay;
  start_time: string;
  end_time: string;
  location?: string;
  enabled: boolean;
}

export interface TeacherMeetingListResponse {
  status: "success";
  data: TeacherMeeting[];
}

export interface TeacherMeetingResponse {
  status: "success";
  data: TeacherMeeting;
}

export interface TeacherOfficeHoursResponse {
  status: "success";
  data: TeacherOfficeHourSlot[];
}
