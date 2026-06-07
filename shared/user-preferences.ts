export type JsonPreferencePrimitive = string | number | boolean | null;

export type JsonPreferenceValue =
  | JsonPreferencePrimitive
  | JsonPreferenceValue[]
  | { [key: string]: JsonPreferenceValue };

export type JsonPreferenceRecord = Record<string, JsonPreferenceValue>;

export const userPreferenceCategories = [
  "teacher_preferences",
  "teacher_notifications",
  "teacher_sla_policies",
  "teacher_sla_escalation_rules",
  "teacher_messages_appearance",
  "teacher_message_notifications",
  "teacher_legal_templates",
  "teacher_email_templates",
  "teacher_message_defaults",
  "teacher_comment_bank",
  "teacher_ai_preferences",
  "student_preferences",
  "student_notifications",
  "parent_preferences",
  "parent_notifications",
] as const;

export type UserPreferenceCategory = (typeof userPreferenceCategories)[number];
export type UserPreferenceRole = "teacher" | "student" | "parent";

export const userPreferenceCategoryRoles: {
  [K in UserPreferenceCategory]: UserPreferenceRole;
} = {
  teacher_preferences: "teacher",
  teacher_notifications: "teacher",
  teacher_sla_policies: "teacher",
  teacher_sla_escalation_rules: "teacher",
  teacher_messages_appearance: "teacher",
  teacher_message_notifications: "teacher",
  teacher_legal_templates: "teacher",
  teacher_email_templates: "teacher",
  teacher_message_defaults: "teacher",
  teacher_comment_bank: "teacher",
  teacher_ai_preferences: "teacher",
  student_preferences: "student",
  student_notifications: "student",
  parent_preferences: "parent",
  parent_notifications: "parent",
};

export interface UserPreferenceResponse<T> {
  status: "success";
  data: T | null;
}

export interface UserPreferenceUpdateResponse<T> {
  status: "success";
  data: T;
}
