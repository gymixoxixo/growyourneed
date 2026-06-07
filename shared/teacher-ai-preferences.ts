export const teacherAiPreferenceLanguages = [
  "English",
  "Spanish",
  "French",
  "Arabic",
  "German",
  "Portuguese",
] as const;

export const teacherAiPreferenceTones = [
  "Professional",
  "Friendly",
  "Formal",
  "Concise",
  "Detailed",
] as const;

export const teacherAiPreferenceHistoryRetentions = [
  "1 day",
  "7 days",
  "30 days",
  "90 days",
  "Never",
] as const;

export type TeacherAiPreferenceLanguage =
  (typeof teacherAiPreferenceLanguages)[number];
export type TeacherAiPreferenceTone =
  (typeof teacherAiPreferenceTones)[number];
export type TeacherAiPreferenceHistoryRetention =
  (typeof teacherAiPreferenceHistoryRetentions)[number];

export interface TeacherAiPreferences {
  language: TeacherAiPreferenceLanguage;
  tone: TeacherAiPreferenceTone;
  autoSuggest: boolean;
  contextualHelp: boolean;
  historyRetention: TeacherAiPreferenceHistoryRetention;
}

export const teacherAiPreferenceDefaults: TeacherAiPreferences = {
  language: "English",
  tone: "Professional",
  autoSuggest: true,
  contextualHelp: true,
  historyRetention: "7 days",
};
