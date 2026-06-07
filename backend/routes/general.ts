import { Response, Router } from "express";
import type {
  SchoolGeneralSettings,
  SchoolGeneralSettingsResponse,
} from "../../shared/school-settings";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  generalSettingsSchema,
  preferencesSchema,
  schoolSettingsReadSchema,
} from "../validations";

const router = Router();
router.use(protect);

interface SettingRow {
  key: string;
  value: string;
}

const generalDefaults: SchoolGeneralSettings = {
  school_name: "",
  contact_email: "admin@school.edu",
  phone_number: "",
  address: "",
  academic_year: "2023-2024",
};

const generalSettingKeys = Object.keys(generalDefaults) as Array<
  keyof SchoolGeneralSettings
>;

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School context is required", 403);
  }
  return req.user.school_id;
}

function isGeneralSettingKey(
  value: string,
): value is keyof SchoolGeneralSettings {
  return generalSettingKeys.includes(value as keyof SchoolGeneralSettings);
}

router.get(
  "/",
  restrictTo("admin"),
  validate(schoolSettingsReadSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<SchoolGeneralSettingsResponse>) => {
      const schoolId = requireSchoolId(req);
      const rows = db
        .prepare(
          "SELECT key, value FROM settings WHERE school_id = ? AND key LIKE 'general_%'",
        )
        .all(schoolId) as SettingRow[];

      const settings: SchoolGeneralSettings = { ...generalDefaults };

      rows.forEach((row) => {
        const field = row.key.replace("general_", "");
        if (isGeneralSettingKey(field)) {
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
  validate(generalSettingsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const settings = req.body as Partial<SchoolGeneralSettings>;

    const stmt = db.prepare(
      "INSERT OR REPLACE INTO settings (key, value, school_id) VALUES (?, ?, ?)",
    );

    Object.entries(settings).forEach(([key, value]) => {
      stmt.run(`general_${key}`, String(value), schoolId);
    });

    res.json({ status: "success" });
  }),
);

// ── User preferences (per-user, not per-school) ────────────

router.get(
  "/preferences",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const rows = db
      .prepare(
        "SELECT key, value FROM settings WHERE school_id = ? AND key LIKE ?",
      )
      .all(req.user.school_id, `prefs_${req.user.id}_%`) as {
      key: string;
      value: string;
    }[];

    const prefs: Record<string, string | number | boolean> = {
      notifications: true,
      compact_mode: false,
      theme: "light",
    };

    rows.forEach((row) => {
      const field = row.key.replace(`prefs_${req.user.id}_`, "");
      let val: string | boolean = row.value;
      if (val === "true") val = true;
      if (val === "false") val = false;
      prefs[field] = val;
    });

    res.json({ status: "success", data: prefs });
  }),
);

router.post(
  "/preferences",
  validate(preferencesSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const allowed = ["notifications", "compact_mode", "theme"];
    const stmt = db.prepare(
      "INSERT OR REPLACE INTO settings (key, value, school_id) VALUES (?, ?, ?)",
    );

    Object.entries(req.body).forEach(([key, value]) => {
      if (allowed.includes(key)) {
        stmt.run(
          `prefs_${req.user.id}_${key}`,
          String(value),
          req.user.school_id,
        );
      }
    });

    res.json({ status: "success" });
  }),
);

export default router;
