export const studentProfilePreferenceDefaults = {
  assignmentReminders: true,
  gradeNotifications: true,
  emailAnnouncements: false,
} as const;

export const studentNotificationPreferenceDefaults = {
  newMessage: true,
  gradeAlert: true,
  attendanceAlert: true,
  assignmentDue: true,
  announcements: false,
  emailDigest: true,
  pushEnabled: false,
} as const;

export const studentProfileStatuses = [
  "active",
  "inactive",
  "graduated",
  "transferred",
] as const;

export type StudentProfileStatus = (typeof studentProfileStatuses)[number];

export interface StudentProfilePreferences {
  assignmentReminders: boolean;
  gradeNotifications: boolean;
  emailAnnouncements: boolean;
}

export interface StudentNotificationPreferences {
  newMessage: boolean;
  gradeAlert: boolean;
  attendanceAlert: boolean;
  assignmentDue: boolean;
  announcements: boolean;
  emailDigest: boolean;
  pushEnabled: boolean;
}

export interface StudentProfileRecord {
  id: string;
  name: string;
  email: string;
  grade: string | null;
  status: StudentProfileStatus;
  parent_name: string | null;
  parent_email: string | null;
  parent_phone: string | null;
  date_of_birth: string | null;
  address: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentProfileUser {
  id: string;
  name: string;
  email: string;
  role: "student";
  phone: string | null;
  avatar_url: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
  student_record: StudentProfileRecord | null;
}

export interface StudentProfileUpdatePayload {
  name?: string;
  email?: string;
  phone?: string | null;
  avatar_url?: string | null;
}

export interface StudentProfileResponse {
  status: "success";
  data: StudentProfileUser;
}

export interface StudentProfilePreferencesResponse {
  status: "success";
  data: StudentProfilePreferences;
}
