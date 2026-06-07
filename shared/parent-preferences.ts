export interface ParentPreferences {
  announcements: boolean;
  feeReminders: boolean;
  gradeAlerts: boolean;
  attendanceAlerts: boolean;
}

export const parentPreferenceDefaults: ParentPreferences = {
  announcements: true,
  feeReminders: true,
  gradeAlerts: false,
  attendanceAlerts: true,
};

export interface ParentNotificationPreferences {
  newMessage: boolean;
  announcements: boolean;
  feeReminders: boolean;
  gradeAlerts: boolean;
  attendanceAlerts: boolean;
  formReminders: boolean;
  conferenceUpdates: boolean;
  emailDigest: boolean;
  pushEnabled: boolean;
}

export const parentNotificationPreferenceDefaults: ParentNotificationPreferences =
  {
    newMessage: true,
    announcements: true,
    feeReminders: true,
    gradeAlerts: true,
    attendanceAlerts: true,
    formReminders: true,
    conferenceUpdates: true,
    emailDigest: true,
    pushEnabled: false,
  };
