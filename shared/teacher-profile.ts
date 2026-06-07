export const teacherProfilePreferenceLanguages = [
  "English",
  "Spanish",
  "French",
  "Arabic",
] as const;

export const teacherProfilePreferenceThemes = [
  "Light",
  "System Default",
] as const;

export const teacherProfilePreferenceTimezones = [
  "UTC",
  "UTC-5 (EST)",
  "UTC-8 (PST)",
  "UTC+1 (CET)",
  "UTC+3 (MSK)",
  "UTC+8 (CST)",
] as const;

export const teacherProfilePreferenceDateFormats = [
  "MM/DD/YYYY",
  "DD/MM/YYYY",
  "YYYY-MM-DD",
] as const;

export type TeacherProfilePreferenceLanguage =
  (typeof teacherProfilePreferenceLanguages)[number];
export type TeacherProfilePreferenceTheme =
  (typeof teacherProfilePreferenceThemes)[number];
export type TeacherProfilePreferenceTimezone =
  (typeof teacherProfilePreferenceTimezones)[number];
export type TeacherProfilePreferenceDateFormat =
  (typeof teacherProfilePreferenceDateFormats)[number];

export interface TeacherProfilePreferences {
  language: TeacherProfilePreferenceLanguage;
  theme: TeacherProfilePreferenceTheme;
  timezone: TeacherProfilePreferenceTimezone;
  dateFormat: TeacherProfilePreferenceDateFormat;
  compactView: boolean;
  showAvatars: boolean;
}

export interface TeacherNotificationPreferences {
  newMessage: boolean;
  gradeAlert: boolean;
  attendanceAlert: boolean;
  assignmentDue: boolean;
  announcements: boolean;
  systemUpdates: boolean;
  emailDigest: boolean;
  pushEnabled: boolean;
}

export const teacherProfilePreferenceDefaults: TeacherProfilePreferences = {
  language: "English",
  theme: "Light",
  timezone: "UTC",
  dateFormat: "MM/DD/YYYY",
  compactView: false,
  showAvatars: true,
};

export const teacherNotificationPreferenceDefaults: TeacherNotificationPreferences =
  {
    newMessage: true,
    gradeAlert: true,
    attendanceAlert: true,
    assignmentDue: true,
    announcements: false,
    systemUpdates: false,
    emailDigest: true,
    pushEnabled: false,
  };

export interface TeacherProfile {
  id: string;
  name: string;
  email: string;
  role: "teacher";
  school_id: string;
  avatar_url: string | null;
  phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface UpdateTeacherProfilePayload {
  name?: string;
  email?: string;
  phone?: string | null;
  avatar_url?: string | null;
}

export interface TeacherProfileResponse {
  status: "success";
  data: TeacherProfile;
}
