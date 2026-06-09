import { type Response, Router } from "express";
import type {
  SchoolGeneralSettings,
  SchoolGeneralSettingsResponse,
  SchoolUserPreferences,
  SchoolUserPreferencesResponse,
} from "../../shared/school-settings";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  listSchoolSettingsByPrefix,
  type SchoolSettingInput,
  upsertSchoolSettings,
} from "../services/school-settings";
import { AppError, catchAsync } from "../utils/error-handler";
import { generalSettingsSchema, preferencesSchema, schoolSettingsReadSchema } from "../validations";

const router = Router();
router.use(protect);

const generalDefaults: SchoolGeneralSettings = {
  school_name: "",
  contact_email: "admin@school.edu",
  phone_number: "",
  address: "",
  academic_year: "2023-2024",
};

const generalSettingKeys = Object.keys(generalDefaults) as Array<keyof SchoolGeneralSettings>;
const preferenceKeys = ["notifications", "compact_mode", "theme"] as const;
const preferenceThemes = ["light", "dark", "system"] as const;
const preferenceDefaults: SchoolUserPreferences = {
  notifications: true,
  compact_mode: false,
  theme: "light",
};

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School context is required", 403);
  }
  return req.user.school_id;
}

function isGeneralSettingKey(value: string): value is keyof SchoolGeneralSettings {
  return generalSettingKeys.includes(value as keyof SchoolGeneralSettings);
}

function isPreferenceTheme(value: string): value is SchoolUserPreferences["theme"] {
  return preferenceThemes.includes(value as SchoolUserPreferences["theme"]);
}

router.get(
  "/",
  restrictTo("admin"),
  validate(schoolSettingsReadSchema),
  catchAsync(async (req: AuthRequest, res: Response<SchoolGeneralSettingsResponse>) => {
    const schoolId = requireSchoolId(req);
    const rows = await listSchoolSettingsByPrefix(schoolId, "general_");

    const settings: SchoolGeneralSettings = { ...generalDefaults };

    for (const row of rows) {
      const field = row.key.replace("general_", "");
      if (isGeneralSettingKey(field)) {
        settings[field] = row.value;
      }
    }

    res.json({ status: "success", data: settings });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(generalSettingsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const settings = req.body as Partial<SchoolGeneralSettings>;
    const rows: SchoolSettingInput[] = [];

    for (const key of generalSettingKeys) {
      const value = settings[key];
      if (value !== undefined) {
        rows.push({ key: `general_${key}`, value: String(value) });
      }
    }

    await upsertSchoolSettings(schoolId, rows);

    res.json({ status: "success" });
  }),
);

// ── User preferences (per-user, not per-school) ────────────

router.get(
  "/preferences",
  catchAsync(async (req: AuthRequest, res: Response<SchoolUserPreferencesResponse>) => {
    const schoolId = requireSchoolId(req);
    const prefix = `prefs_${req.user.id}_`;
    const rows = await listSchoolSettingsByPrefix(schoolId, prefix);
    const prefs: SchoolUserPreferences = { ...preferenceDefaults };

    for (const row of rows) {
      const field = row.key.replace(prefix, "");
      if (field === "notifications" || field === "compact_mode") {
        prefs[field] = row.value === "true";
      }
      if (field === "theme" && isPreferenceTheme(row.value)) {
        prefs.theme = row.value;
      }
    }

    res.json({ status: "success", data: prefs });
  }),
);

router.post(
  "/preferences",
  validate(preferencesSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const settings = req.body as Partial<SchoolUserPreferences>;
    const rows: SchoolSettingInput[] = [];

    for (const key of preferenceKeys) {
      const value = settings[key];
      if (value !== undefined) {
        rows.push({ key: `prefs_${req.user.id}_${key}`, value: String(value) });
      }
    }

    await upsertSchoolSettings(schoolId, rows);

    res.json({ status: "success" });
  }),
);

export default router;
