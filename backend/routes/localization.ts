import { type Response, Router } from "express";
import type {
  SchoolLocalizationSettings,
  SchoolLocalizationSettingsResponse,
} from "../../shared/school-settings";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  listSchoolSettingsByPrefix,
  type SchoolSettingInput,
  upsertSchoolSettings,
} from "../services/school-settings";
import { AppError, catchAsync } from "../utils/error-handler";
import { localizationSettingsSchema, schoolSettingsReadSchema } from "../validations";

const router = Router();
router.use(protect);

const localizationDefaults: SchoolLocalizationSettings = {
  timezone: "UTC",
  date_format: "YYYY-MM-DD",
  currency: "USD",
  language: "English",
};

const localizationSettingKeys = Object.keys(localizationDefaults) as Array<
  keyof SchoolLocalizationSettings
>;

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School context is required", 403);
  }
  return req.user.school_id;
}

function isLocalizationSettingKey(value: string): value is keyof SchoolLocalizationSettings {
  return localizationSettingKeys.includes(value as keyof SchoolLocalizationSettings);
}

router.get(
  "/",
  restrictTo("admin"),
  validate(schoolSettingsReadSchema),
  catchAsync(async (req: AuthRequest, res: Response<SchoolLocalizationSettingsResponse>) => {
    const schoolId = requireSchoolId(req);
    const rows = await listSchoolSettingsByPrefix(schoolId, "localization_");

    const settings: SchoolLocalizationSettings = { ...localizationDefaults };

    for (const row of rows) {
      const field = row.key.replace("localization_", "");
      if (isLocalizationSettingKey(field)) {
        settings[field] = row.value;
      }
    }

    res.json({ status: "success", data: settings });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(localizationSettingsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const settings = req.body as Partial<SchoolLocalizationSettings>;
    const rows: SchoolSettingInput[] = [];

    for (const key of localizationSettingKeys) {
      const value = settings[key];
      if (value !== undefined) {
        rows.push({ key: `localization_${key}`, value: String(value) });
      }
    }

    await upsertSchoolSettings(schoolId, rows);

    res.json({ status: "success" });
  }),
);

export default router;
