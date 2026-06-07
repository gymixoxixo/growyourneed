export const teacherSlaPolicyResponseTimes = [
  "1h",
  "2h",
  "4h",
  "8h",
  "24h",
  "48h",
] as const;

export const teacherSlaPolicyPriorities = [
  "low",
  "normal",
  "high",
  "critical",
] as const;

export type TeacherSlaPolicyResponseTime =
  (typeof teacherSlaPolicyResponseTimes)[number];
export type TeacherSlaPolicyPriority =
  (typeof teacherSlaPolicyPriorities)[number];

export const teacherSlaPolicyIdMaxLength = 80;
export const teacherSlaPolicyNameMaxLength = 80;
export const teacherSlaPolicyMaxItems = 25;

export interface TeacherSlaPolicy {
  id: string;
  name: string;
  responseTime: TeacherSlaPolicyResponseTime;
  priority: TeacherSlaPolicyPriority;
}

export interface TeacherSlaEscalationRules {
  escalateDeptHead: boolean;
  autoAssignUrgent: boolean;
}

export interface TeacherSlaPoliciesPreference {
  policies: TeacherSlaPolicy[];
  escalationRules: TeacherSlaEscalationRules;
}

export const teacherSlaPolicyDefaults: TeacherSlaPolicy[] = [
  {
    id: "default_1",
    name: "Standard Response",
    responseTime: "24h",
    priority: "normal",
  },
  {
    id: "default_2",
    name: "Urgent Escalation",
    responseTime: "2h",
    priority: "high",
  },
] as const satisfies TeacherSlaPolicy[];

export const teacherSlaEscalationRuleDefaults: TeacherSlaEscalationRules = {
  escalateDeptHead: true,
  autoAssignUrgent: true,
};

export const teacherSlaPoliciesPreferenceDefaults: TeacherSlaPoliciesPreference =
  {
    policies: teacherSlaPolicyDefaults.map((policy) => ({ ...policy })),
    escalationRules: { ...teacherSlaEscalationRuleDefaults },
  };

export const teacherCommentBankCategories = [
  "positive",
  "neutral",
  "improvement",
  "concern",
] as const;

export type TeacherCommentBankCategory =
  (typeof teacherCommentBankCategories)[number];

export const teacherCommentBankIdMaxLength = 80;
export const teacherCommentBankTextMaxLength = 500;
export const teacherCommentBankMaxItems = 100;

export interface TeacherCommentBankEntry {
  id: string;
  text: string;
  category: TeacherCommentBankCategory;
}

export interface TeacherCommentBankPreference {
  comments: TeacherCommentBankEntry[];
}

export const teacherCommentBankDefaults: TeacherCommentBankEntry[] = [
  {
    id: "default_1",
    text: "Excellent work! Shows deep understanding of the material.",
    category: "positive",
  },
  {
    id: "default_2",
    text: "Good effort. Keep practicing to improve accuracy.",
    category: "neutral",
  },
  {
    id: "default_3",
    text: "Needs to review the core concepts and resubmit.",
    category: "improvement",
  },
  {
    id: "default_4",
    text: "Outstanding creativity and critical thinking demonstrated.",
    category: "positive",
  },
  {
    id: "default_5",
    text: "Please see me during office hours to discuss this assignment.",
    category: "concern",
  },
] as const satisfies TeacherCommentBankEntry[];

export const teacherCommentBankPreferenceDefaults: TeacherCommentBankPreference =
  {
    comments: teacherCommentBankDefaults.map((comment) => ({ ...comment })),
  };

export const teacherEmailTemplateIdMaxLength = 80;
export const teacherEmailTemplateNameMaxLength = 120;
export const teacherEmailTemplateSubjectMaxLength = 180;
export const teacherEmailTemplateBodyMaxLength = 4000;
export const teacherEmailTemplateMaxItems = 50;

export interface TeacherEmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
}

export interface TeacherEmailTemplateVariable {
  variable: string;
  description: string;
}

export interface TeacherEmailTemplatesPreference {
  templates: TeacherEmailTemplate[];
}

export const teacherEmailTemplateDefaults: TeacherEmailTemplate[] = [
  {
    id: "default_1",
    name: "Welcome Parent",
    subject: "Welcome to {{school_name}}",
    body: "Dear {{parent_name}},\n\nWelcome to {{school_name}}! Your child {{student_name}} has been enrolled in {{class_name}}.",
  },
  {
    id: "default_2",
    name: "Assignment Reminder",
    subject: "Reminder: {{assignment_title}} Due Soon",
    body: "Hi {{parent_name}},\n\nThis is a reminder that {{assignment_title}} is due on {{due_date}}.",
  },
] as const satisfies TeacherEmailTemplate[];

export const teacherEmailTemplateVariables: TeacherEmailTemplateVariable[] = [
  { variable: "{{student_name}}", description: "The student's full name" },
  { variable: "{{parent_name}}", description: "The parent/guardian's name" },
  { variable: "{{class_name}}", description: "Name of the class" },
  { variable: "{{school_name}}", description: "School name" },
  { variable: "{{assignment_title}}", description: "Assignment title" },
  { variable: "{{due_date}}", description: "Assignment due date" },
  { variable: "{{teacher_name}}", description: "Your name" },
] as const satisfies TeacherEmailTemplateVariable[];

export const teacherEmailTemplatesPreferenceDefaults: TeacherEmailTemplatesPreference =
  {
    templates: teacherEmailTemplateDefaults.map((template) => ({
      ...template,
    })),
  };

export const teacherLegalTemplateCategories = [
  "general",
  "privacy",
  "consent",
  "policy",
  "compliance",
] as const;

export type TeacherLegalTemplateCategory =
  (typeof teacherLegalTemplateCategories)[number];

export const teacherLegalTemplateIdMaxLength = 80;
export const teacherLegalTemplateNameMaxLength = 120;
export const teacherLegalTemplateSubjectMaxLength = 180;
export const teacherLegalTemplateContentMaxLength = 5000;
export const teacherLegalTemplateMaxItems = 50;

export interface TeacherLegalTemplate {
  id: string;
  name: string;
  subject: string;
  content: string;
  category: TeacherLegalTemplateCategory;
}

export interface TeacherLegalTemplatesPreference {
  templates: TeacherLegalTemplate[];
}

export const teacherLegalTemplateDefaults: TeacherLegalTemplate[] = [
  {
    id: "default_1",
    name: "GDPR Consent",
    subject: "Data Processing Consent",
    content:
      "As per GDPR regulations, we are writing to inform you that we collect and process personal data related to your child's enrollment and academic progress. This data is used solely for educational purposes and is stored securely in compliance with applicable data protection laws.",
    category: "privacy",
  },
  {
    id: "default_2",
    name: "Photo Release",
    subject: "Permission for Media Use",
    content:
      "We request your permission to use photos and videos of your child taken during school events, classroom activities, and field trips for our school website, newsletters, and social media channels. Your child's name will not be associated with published media without additional consent.",
    category: "consent",
  },
] as const satisfies TeacherLegalTemplate[];

export const teacherLegalTemplatesPreferenceDefaults: TeacherLegalTemplatesPreference =
  {
    templates: teacherLegalTemplateDefaults.map((template) => ({
      ...template,
    })),
  };

export interface TeacherMessageNotificationChannels {
  email: boolean;
  push: boolean;
  sms: boolean;
}

export interface TeacherMessageNotificationRules {
  newMessage: boolean;
  reply: boolean;
  urgent: boolean;
  unreadReminder: boolean;
}

export interface TeacherMessageNotificationQuietHours {
  enabled: boolean;
  start: string;
  end: string;
}

export interface TeacherMessageNotificationsPreference {
  channels: TeacherMessageNotificationChannels;
  rules: TeacherMessageNotificationRules;
  quiet: TeacherMessageNotificationQuietHours;
}

export const teacherMessageNotificationsPreferenceDefaults: TeacherMessageNotificationsPreference =
  {
    channels: {
      email: true,
      push: true,
      sms: false,
    },
    rules: {
      newMessage: true,
      reply: true,
      urgent: true,
      unreadReminder: true,
    },
    quiet: {
      enabled: false,
      start: "22:00",
      end: "07:00",
    },
  };

export const teacherMessageDefaultReplyDelays = [
  "immediately",
  "1h",
  "24h",
] as const;

export const teacherMessageDefaultTimezones = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Europe/London",
] as const;

export type TeacherMessageReplyDelay =
  (typeof teacherMessageDefaultReplyDelays)[number];
export type TeacherMessageDefaultTimezone =
  (typeof teacherMessageDefaultTimezones)[number];

export const teacherMessageDefaultSubjectMaxLength = 160;
export const teacherMessageDefaultSignatureMaxLength = 1000;

export interface TeacherMessageDefaultGeneralPrefs {
  signature: string;
  defaultSubject: string;
  autoReply: boolean;
}

export interface TeacherMessageDefaultReplyPrefs {
  replyDelay: TeacherMessageReplyDelay;
  includeOriginal: boolean;
}

export interface TeacherMessageDefaultSchedulingPrefs {
  sendAt: string;
  timezone: TeacherMessageDefaultTimezone;
}

export interface TeacherMessageDefaultsPreference {
  general: TeacherMessageDefaultGeneralPrefs;
  reply: TeacherMessageDefaultReplyPrefs;
  scheduling: TeacherMessageDefaultSchedulingPrefs;
}

export const teacherMessageDefaultsPreferenceDefaults: TeacherMessageDefaultsPreference =
  {
    general: {
      signature: "",
      defaultSubject: "",
      autoReply: false,
    },
    reply: {
      replyDelay: "immediately",
      includeOriginal: true,
    },
    scheduling: {
      sendAt: "09:00",
      timezone: "UTC",
    },
  };

export const teacherMessagesAppearanceFontSizes = [
  "small",
  "medium",
  "large",
] as const;

export const teacherMessagesAppearanceDensities = [
  "compact",
  "comfortable",
  "spacious",
] as const;

export const teacherMessagesAppearancePreviewModes = [
  "split",
  "full",
  "hidden",
] as const;

export const teacherMessagesAppearanceSortOrders = [
  "newest",
  "oldest",
  "unread",
] as const;

export type TeacherMessagesAppearanceFontSize =
  (typeof teacherMessagesAppearanceFontSizes)[number];
export type TeacherMessagesAppearanceDensity =
  (typeof teacherMessagesAppearanceDensities)[number];
export type TeacherMessagesAppearancePreviewMode =
  (typeof teacherMessagesAppearancePreviewModes)[number];
export type TeacherMessagesAppearanceSortOrder =
  (typeof teacherMessagesAppearanceSortOrders)[number];

export const teacherMessagesAppearanceAccentColorMaxLength = 7;
export const teacherMessagesAppearanceSignatureMaxLength = 1000;

export interface TeacherMessagesAppearanceThemePrefs {
  accentColor: string;
  fontSize: TeacherMessagesAppearanceFontSize;
  density: TeacherMessagesAppearanceDensity;
}

export interface TeacherMessagesAppearanceLayoutPrefs {
  preview: TeacherMessagesAppearancePreviewMode;
  sortBy: TeacherMessagesAppearanceSortOrder;
}

export interface TeacherMessagesAppearanceSignaturePrefs {
  text: string;
  showAvatar: boolean;
}

export interface TeacherMessagesAppearancePreference {
  theme: TeacherMessagesAppearanceThemePrefs;
  layout: TeacherMessagesAppearanceLayoutPrefs;
  signature: TeacherMessagesAppearanceSignaturePrefs;
}

export const teacherMessagesAppearancePreferenceDefaults: TeacherMessagesAppearancePreference =
  {
    theme: {
      accentColor: "#4F46E5",
      fontSize: "medium",
      density: "comfortable",
    },
    layout: {
      preview: "split",
      sortBy: "newest",
    },
    signature: {
      text: "",
      showAvatar: true,
    },
  };
