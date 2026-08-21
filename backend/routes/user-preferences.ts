import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import {
  type ParentNotificationPreferences,
  type ParentPreferences,
  parentNotificationPreferenceDefaults,
  parentPreferenceDefaults,
} from "../../shared/parent-preferences";
import {
  type StudentNotificationPreferences,
  type StudentProfilePreferences,
  studentNotificationPreferenceDefaults,
  studentProfilePreferenceDefaults,
} from "../../shared/student-profile";
import {
  type TeacherAiPreferences,
  teacherAiPreferenceDefaults,
} from "../../shared/teacher-ai-preferences";
import {
  type TeacherCommentBankPreference,
  type TeacherEmailTemplatesPreference,
  type TeacherLegalTemplatesPreference,
  type TeacherMessageDefaultsPreference,
  type TeacherMessageNotificationsPreference,
  type TeacherMessagesAppearancePreference,
  type TeacherSlaPoliciesPreference,
  teacherCommentBankPreferenceDefaults,
  teacherEmailTemplatesPreferenceDefaults,
  teacherLegalTemplatesPreferenceDefaults,
  teacherMessageDefaultsPreferenceDefaults,
  teacherMessageNotificationsPreferenceDefaults,
  teacherMessagesAppearancePreferenceDefaults,
  teacherSlaEscalationRuleDefaults,
  teacherSlaPoliciesPreferenceDefaults,
} from "../../shared/teacher-message-preferences";
import {
  type TeacherNotificationPreferences,
  type TeacherProfilePreferences,
  teacherNotificationPreferenceDefaults,
  teacherProfilePreferenceDefaults,
} from "../../shared/teacher-profile";
import type { JsonPreferenceRecord, UserPreferenceCategory } from "../../shared/user-preferences";
import {
  userPreferenceCategories,
  userPreferenceCategoryRoles,
} from "../../shared/user-preferences";
import { qGet, qRun } from "../db-query";
import { type AuthRequest, protect } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  jsonPreferenceRecordSchema,
  parentNotificationPreferencesDataSchema,
  parentNotificationPreferencesStoredSchema,
  parentPreferencesDataSchema,
  parentPreferencesStoredSchema,
  studentNotificationPreferencesDataSchema,
  studentNotificationPreferencesStoredSchema,
  studentProfilePreferencesDataSchema,
  studentProfilePreferencesStoredSchema,
  teacherAiPreferencesDataSchema,
  teacherAiPreferencesStoredSchema,
  teacherCommentBankDataSchema,
  teacherCommentBankStoredSchema,
  teacherEmailTemplatesDataSchema,
  teacherEmailTemplatesStoredSchema,
  teacherLegalTemplatesDataSchema,
  teacherLegalTemplatesStoredSchema,
  teacherMessageDefaultsDataSchema,
  teacherMessageDefaultsStoredSchema,
  teacherMessageNotificationsDataSchema,
  teacherMessageNotificationsStoredSchema,
  teacherMessagesAppearanceDataSchema,
  teacherMessagesAppearanceStoredSchema,
  teacherNotificationPreferencesDataSchema,
  teacherNotificationPreferencesStoredSchema,
  teacherProfilePreferencesDataSchema,
  teacherProfilePreferencesStoredSchema,
  teacherSlaPoliciesDataSchema,
  teacherSlaPoliciesStoredSchema,
  userPreferenceReadSchema,
  userPreferenceUpdateSchema,
} from "../validations";

const router = Router();
router.use(protect);

const USER_PREFERENCE_COLUMNS =
  "id, user_id, category, preferences, school_id, created_at, updated_at";

interface UserPrefRow {
  id: string;
  user_id: string;
  category: string;
  preferences: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

type UserPreferenceData =
  | JsonPreferenceRecord
  | TeacherAiPreferences
  | TeacherCommentBankPreference
  | TeacherEmailTemplatesPreference
  | TeacherLegalTemplatesPreference
  | TeacherMessageDefaultsPreference
  | TeacherMessageNotificationsPreference
  | TeacherMessagesAppearancePreference
  | TeacherProfilePreferences
  | TeacherNotificationPreferences
  | StudentProfilePreferences
  | StudentNotificationPreferences
  | ParentPreferences
  | ParentNotificationPreferences
  | TeacherSlaPoliciesPreference;

interface UserPreferenceUpdateBody {
  preferences: JsonPreferenceRecord;
}

interface PreferenceParseError {
  errors: Array<{ message: string }>;
}

type PreferenceParseResult<T extends UserPreferenceData> =
  | { success: true; data: T }
  | { success: false; error: PreferenceParseError };

interface IncomingPreferenceSchema<T extends UserPreferenceData> {
  safeParse(value: unknown): PreferenceParseResult<T>;
}

function getCategory(rawCategory: string): UserPreferenceCategory {
  if (userPreferenceCategories.includes(rawCategory as UserPreferenceCategory)) {
    return rawCategory as UserPreferenceCategory;
  }

  throw new AppError("Invalid preference category", 400);
}

function requireCategoryAccess(req: AuthRequest, category: UserPreferenceCategory) {
  const expectedRole = userPreferenceCategoryRoles[category];

  if (req.user.role !== expectedRole) {
    throw new AppError("You do not have permission to perform this action", 403);
  }

  if (!req.user.school_id) {
    throw new AppError("School context is required for user preferences", 403);
  }

  return req.user.school_id;
}

function parseStoredPreferences(row: UserPrefRow): JsonPreferenceRecord {
  try {
    const parsed = JSON.parse(row.preferences) as JsonPreferenceRecord;
    const result = jsonPreferenceRecordSchema.safeParse(parsed);

    if (!result.success) {
      throw new AppError("Stored preferences are malformed", 500);
    }

    return result.data;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError("Stored preferences are malformed", 500);
  }
}

function normalizeTeacherProfilePreferences(
  preferences: JsonPreferenceRecord | null,
): TeacherProfilePreferences {
  if (!preferences) {
    return { ...teacherProfilePreferenceDefaults };
  }

  const parsed = teacherProfilePreferencesStoredSchema.safeParse(preferences);

  if (!parsed.success) {
    throw new AppError("Stored teacher preferences are malformed", 500);
  }

  return {
    ...teacherProfilePreferenceDefaults,
    ...parsed.data,
  };
}

function normalizeTeacherNotificationPreferences(
  preferences: JsonPreferenceRecord | null,
): TeacherNotificationPreferences {
  if (!preferences) {
    return { ...teacherNotificationPreferenceDefaults };
  }

  const parsed = teacherNotificationPreferencesStoredSchema.safeParse(preferences);

  if (!parsed.success) {
    throw new AppError("Stored teacher notification preferences are malformed", 500);
  }

  return {
    ...teacherNotificationPreferenceDefaults,
    ...parsed.data,
  };
}

function normalizeParentPreferences(preferences: JsonPreferenceRecord | null): ParentPreferences {
  if (!preferences) {
    return { ...parentPreferenceDefaults };
  }

  const parsed = parentPreferencesStoredSchema.safeParse(preferences);

  if (!parsed.success) {
    throw new AppError("Stored parent preferences are malformed", 500);
  }

  return {
    ...parentPreferenceDefaults,
    ...parsed.data,
  };
}

function normalizeParentNotificationPreferences(
  preferences: JsonPreferenceRecord | null,
): ParentNotificationPreferences {
  if (!preferences) {
    return { ...parentNotificationPreferenceDefaults };
  }

  const parsed = parentNotificationPreferencesStoredSchema.safeParse(preferences);

  if (!parsed.success) {
    throw new AppError("Stored parent notification preferences are malformed", 500);
  }

  return {
    ...parentNotificationPreferenceDefaults,
    ...parsed.data,
  };
}

function normalizeStudentProfilePreferences(
  preferences: JsonPreferenceRecord | null,
): StudentProfilePreferences {
  if (!preferences) {
    return { ...studentProfilePreferenceDefaults };
  }

  const parsed = studentProfilePreferencesStoredSchema.safeParse(preferences);

  if (!parsed.success) {
    throw new AppError("Stored student preferences are malformed", 500);
  }

  return {
    ...studentProfilePreferenceDefaults,
    ...parsed.data,
  };
}

function normalizeStudentNotificationPreferences(
  preferences: JsonPreferenceRecord | null,
): StudentNotificationPreferences {
  if (!preferences) {
    return { ...studentNotificationPreferenceDefaults };
  }

  const parsed = studentNotificationPreferencesStoredSchema.safeParse(preferences);

  if (!parsed.success) {
    throw new AppError("Stored student notification preferences are malformed", 500);
  }

  return {
    ...studentNotificationPreferenceDefaults,
    ...parsed.data,
  };
}

function normalizeTeacherAiPreferences(
  preferences: JsonPreferenceRecord | null,
): TeacherAiPreferences {
  if (!preferences) {
    return { ...teacherAiPreferenceDefaults };
  }

  const parsed = teacherAiPreferencesStoredSchema.safeParse(preferences);

  if (!parsed.success) {
    throw new AppError("Stored teacher AI preferences are malformed", 500);
  }

  return {
    ...teacherAiPreferenceDefaults,
    ...parsed.data,
  };
}

function normalizeTeacherSlaPolicies(
  preferences: JsonPreferenceRecord | null,
): TeacherSlaPoliciesPreference {
  if (!preferences) {
    return {
      policies: teacherSlaPoliciesPreferenceDefaults.policies.map((policy) => ({
        ...policy,
      })),
      escalationRules: { ...teacherSlaEscalationRuleDefaults },
    };
  }

  const parsed = teacherSlaPoliciesStoredSchema.safeParse(preferences);

  if (!parsed.success) {
    throw new AppError("Stored teacher SLA policies are malformed", 500);
  }

  return {
    policies:
      parsed.data.policies ??
      teacherSlaPoliciesPreferenceDefaults.policies.map((policy) => ({
        ...policy,
      })),
    escalationRules: {
      ...teacherSlaEscalationRuleDefaults,
      ...parsed.data.escalationRules,
    },
  };
}

function normalizeTeacherCommentBank(
  preferences: JsonPreferenceRecord | null,
): TeacherCommentBankPreference {
  if (!preferences) {
    return {
      comments: teacherCommentBankPreferenceDefaults.comments.map((comment) => ({
        ...comment,
      })),
    };
  }

  const parsed = teacherCommentBankStoredSchema.safeParse(preferences);

  if (!parsed.success) {
    throw new AppError("Stored teacher comment bank is malformed", 500);
  }

  return {
    comments:
      parsed.data.comments ??
      teacherCommentBankPreferenceDefaults.comments.map((comment) => ({
        ...comment,
      })),
  };
}

function normalizeTeacherEmailTemplates(
  preferences: JsonPreferenceRecord | null,
): TeacherEmailTemplatesPreference {
  if (!preferences) {
    return {
      templates: teacherEmailTemplatesPreferenceDefaults.templates.map((template) => ({
        ...template,
      })),
    };
  }

  const parsed = teacherEmailTemplatesStoredSchema.safeParse(preferences);

  if (!parsed.success) {
    throw new AppError("Stored teacher email templates are malformed", 500);
  }

  return {
    templates:
      parsed.data.templates ??
      teacherEmailTemplatesPreferenceDefaults.templates.map((template) => ({
        ...template,
      })),
  };
}

function normalizeTeacherLegalTemplates(
  preferences: JsonPreferenceRecord | null,
): TeacherLegalTemplatesPreference {
  if (!preferences) {
    return {
      templates: teacherLegalTemplatesPreferenceDefaults.templates.map((template) => ({
        ...template,
      })),
    };
  }

  const parsed = teacherLegalTemplatesStoredSchema.safeParse(preferences);

  if (!parsed.success) {
    throw new AppError("Stored teacher legal templates are malformed", 500);
  }

  return {
    templates:
      parsed.data.templates ??
      teacherLegalTemplatesPreferenceDefaults.templates.map((template) => ({
        ...template,
      })),
  };
}

function normalizeTeacherMessageNotifications(
  preferences: JsonPreferenceRecord | null,
): TeacherMessageNotificationsPreference {
  if (!preferences) {
    return {
      channels: { ...teacherMessageNotificationsPreferenceDefaults.channels },
      rules: { ...teacherMessageNotificationsPreferenceDefaults.rules },
      quiet: { ...teacherMessageNotificationsPreferenceDefaults.quiet },
    };
  }

  const parsed = teacherMessageNotificationsStoredSchema.safeParse(preferences);

  if (!parsed.success) {
    throw new AppError("Stored teacher message notification preferences are malformed", 500);
  }

  return {
    channels: {
      ...teacherMessageNotificationsPreferenceDefaults.channels,
      ...parsed.data.channels,
    },
    rules: {
      ...teacherMessageNotificationsPreferenceDefaults.rules,
      ...parsed.data.rules,
    },
    quiet: {
      ...teacherMessageNotificationsPreferenceDefaults.quiet,
      ...parsed.data.quiet,
    },
  };
}

function normalizeTeacherMessageDefaults(
  preferences: JsonPreferenceRecord | null,
): TeacherMessageDefaultsPreference {
  if (!preferences) {
    return {
      general: { ...teacherMessageDefaultsPreferenceDefaults.general },
      reply: { ...teacherMessageDefaultsPreferenceDefaults.reply },
      scheduling: { ...teacherMessageDefaultsPreferenceDefaults.scheduling },
    };
  }

  const parsed = teacherMessageDefaultsStoredSchema.safeParse(preferences);

  if (!parsed.success) {
    throw new AppError("Stored teacher message defaults are malformed", 500);
  }

  return {
    general: {
      ...teacherMessageDefaultsPreferenceDefaults.general,
      ...parsed.data.general,
    },
    reply: {
      ...teacherMessageDefaultsPreferenceDefaults.reply,
      ...parsed.data.reply,
    },
    scheduling: {
      ...teacherMessageDefaultsPreferenceDefaults.scheduling,
      ...parsed.data.scheduling,
    },
  };
}

function normalizeTeacherMessagesAppearance(
  preferences: JsonPreferenceRecord | null,
): TeacherMessagesAppearancePreference {
  if (!preferences) {
    return {
      theme: { ...teacherMessagesAppearancePreferenceDefaults.theme },
      layout: { ...teacherMessagesAppearancePreferenceDefaults.layout },
      signature: { ...teacherMessagesAppearancePreferenceDefaults.signature },
    };
  }

  const parsed = teacherMessagesAppearanceStoredSchema.safeParse(preferences);

  if (!parsed.success) {
    throw new AppError("Stored teacher message appearance preferences are malformed", 500);
  }

  return {
    theme: {
      ...teacherMessagesAppearancePreferenceDefaults.theme,
      ...parsed.data.theme,
    },
    layout: {
      ...teacherMessagesAppearancePreferenceDefaults.layout,
      ...parsed.data.layout,
    },
    signature: {
      ...teacherMessagesAppearancePreferenceDefaults.signature,
      ...parsed.data.signature,
    },
  };
}

function normalizeStoredPreferences(
  category: UserPreferenceCategory,
  row: UserPrefRow | undefined,
): UserPreferenceData | null {
  const stored = row ? parseStoredPreferences(row) : null;

  if (category === "teacher_preferences") {
    return normalizeTeacherProfilePreferences(stored);
  }

  if (category === "teacher_notifications") {
    return normalizeTeacherNotificationPreferences(stored);
  }

  if (category === "parent_preferences") {
    return normalizeParentPreferences(stored);
  }

  if (category === "parent_notifications") {
    return normalizeParentNotificationPreferences(stored);
  }

  if (category === "student_preferences") {
    return normalizeStudentProfilePreferences(stored);
  }

  if (category === "student_notifications") {
    return normalizeStudentNotificationPreferences(stored);
  }

  if (category === "teacher_ai_preferences") {
    return normalizeTeacherAiPreferences(stored);
  }

  if (category === "teacher_sla_policies") {
    return normalizeTeacherSlaPolicies(stored);
  }

  if (category === "teacher_comment_bank") {
    return normalizeTeacherCommentBank(stored);
  }

  if (category === "teacher_email_templates") {
    return normalizeTeacherEmailTemplates(stored);
  }

  if (category === "teacher_legal_templates") {
    return normalizeTeacherLegalTemplates(stored);
  }

  if (category === "teacher_message_notifications") {
    return normalizeTeacherMessageNotifications(stored);
  }

  if (category === "teacher_message_defaults") {
    return normalizeTeacherMessageDefaults(stored);
  }

  if (category === "teacher_messages_appearance") {
    return normalizeTeacherMessagesAppearance(stored);
  }

  return stored;
}

const incomingPreferenceSchemas = {
  teacher_preferences: teacherProfilePreferencesDataSchema,
  teacher_notifications: teacherNotificationPreferencesDataSchema,
  parent_preferences: parentPreferencesDataSchema,
  parent_notifications: parentNotificationPreferencesDataSchema,
  student_preferences: studentProfilePreferencesDataSchema,
  student_notifications: studentNotificationPreferencesDataSchema,
  teacher_ai_preferences: teacherAiPreferencesDataSchema,
  teacher_sla_policies: teacherSlaPoliciesDataSchema,
  teacher_comment_bank: teacherCommentBankDataSchema,
  teacher_email_templates: teacherEmailTemplatesDataSchema,
  teacher_legal_templates: teacherLegalTemplatesDataSchema,
  teacher_message_notifications: teacherMessageNotificationsDataSchema,
  teacher_message_defaults: teacherMessageDefaultsDataSchema,
  teacher_messages_appearance: teacherMessagesAppearanceDataSchema,
} satisfies Partial<Record<UserPreferenceCategory, IncomingPreferenceSchema<UserPreferenceData>>>;

function parseIncomingPreferences(
  schema: IncomingPreferenceSchema<UserPreferenceData>,
  preferences: JsonPreferenceRecord,
): UserPreferenceData {
  const parsed = schema.safeParse(preferences);

  if (!parsed.success) {
    throw new AppError(parsed.error.errors.map((error) => error.message).join(", "), 400);
  }

  return parsed.data;
}

function normalizeIncomingPreferences(
  category: UserPreferenceCategory,
  preferences: JsonPreferenceRecord,
): UserPreferenceData {
  const schema = incomingPreferenceSchemas[category];
  return schema ? parseIncomingPreferences(schema, preferences) : preferences;
}

// GET /api/user-preferences/:category
router.get(
  "/:category",
  validate(userPreferenceReadSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const category = getCategory(req.params.category);
    const schoolId = requireCategoryAccess(req, category);

    const row = await qGet<UserPrefRow>(
      `SELECT ${USER_PREFERENCE_COLUMNS} FROM user_preferences WHERE user_id = ? AND category = ? AND school_id = ?`,
      [req.user.id, category, schoolId],
    );

    const data = normalizeStoredPreferences(category, row);
    res.json({ status: "success", data });
  }),
);

// PUT /api/user-preferences/:category
router.put(
  "/:category",
  validate(userPreferenceUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const category = getCategory(req.params.category);
    const schoolId = requireCategoryAccess(req, category);
    const body = req.body as UserPreferenceUpdateBody;
    const preferences = normalizeIncomingPreferences(category, body.preferences);

    const prefsJson = JSON.stringify(preferences);
    const existing = await qGet<{ id: string }>(
      "SELECT id FROM user_preferences WHERE user_id = ? AND category = ? AND school_id = ?",
      [req.user.id, category, schoolId],
    );

    if (existing) {
      await qRun(
        "UPDATE user_preferences SET preferences = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [prefsJson, existing.id],
      );
    } else {
      const id = uuidv4();
      await qRun(
        "INSERT INTO user_preferences (id, user_id, category, preferences, school_id) VALUES (?, ?, ?, ?, ?)",
        [id, req.user.id, category, prefsJson, schoolId],
      );
    }

    res.json({ status: "success", data: preferences });
  }),
);

export default router;
