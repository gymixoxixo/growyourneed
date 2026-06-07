import { Response, Router } from "express";
import type {
  SchoolLocalizationSettings,
  SchoolLocalizationSettingsResponse,
} from "../../shared/school-settings";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  localizationSettingsSchema,
  schoolSettingsReadSchema,
} from "../validations";

const router = Router();
router.use(protect);

interface SettingRow {
  key: string;
  value: string;
}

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

function isLocalizationSettingKey(
  value: string,
): value is keyof SchoolLocalizationSettings {
  return localizationSettingKeys.includes(
    value as keyof SchoolLocalizationSettings,
  );
}

router.get(
  "/",
  restrictTo("admin"),
  validate(schoolSettingsReadSchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<SchoolLocalizationSettingsResponse>,
    ) => {
      const schoolId = requireSchoolId(req);
      const rows = db
        .prepare(
          "SELECT key, value FROM settings WHERE school_id = ? AND key LIKE 'localization_%'",
        )
        .all(schoolId) as SettingRow[];

      const settings: SchoolLocalizationSettings = { ...localizationDefaults };

      rows.forEach((row) => {
        const field = row.key.replace("localization_", "");
        if (isLocalizationSettingKey(field)) {
          settings[field] = row.value;
        }
      });

      res.json({ status: "success", data: settings });
    },
  ),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(localizationSettingsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const settings = req.body as Partial<SchoolLocalizationSettings>;
    const stmt = db.prepare(
      "INSERT OR REPLACE INTO settings (key, value, school_id) VALUES (?, ?, ?)",
    );

    Object.entries(settings).forEach(([key, value]) => {
      stmt.run(`localization_${key}`, String(value), schoolId);
    });

    res.json({ status: "success" });
  }),
);

export default router;
