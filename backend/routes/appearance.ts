import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AppearanceSettings,
  AppearanceSettingsResponse,
  AppearanceSettingsUpdatePayload,
  AppearanceStatusResponse,
  AppearanceThemeExport,
  AppearanceThemeExportResponse,
  AppearanceThemeImportPayload,
  AppearanceThemeImportResponse,
  AppearanceUploadResponse,
} from "../../shared/appearance";
import { appearanceSettingKeys, appearanceThemeImportKeys } from "../../shared/appearance";
import { knex, qAll, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { uploadAppearanceAsset } from "../middleware/upload";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import logger from "../utils/logger";
import { deleteFile, uploadMulterFile } from "../utils/storage";
import {
  appearanceAssetUploadSchema,
  appearanceDeleteLogoSchema,
  appearanceExportSchema,
  appearanceImportSchema,
  appearanceReadSchema,
  appearanceResetSchema,
  appearanceSchema,
} from "../validations";

const router = Router();
router.use(protect);

const DEFAULTS: AppearanceSettings = {
  theme: "light",
  primary_color: "#4F46E5",
  page_bg: "#F4F5F7",
  border_radius: "16",
  header_bg: "#FFFFFF",
  header_text: "#1F2937",
  subnav_bg: "#1e3a5f",
  subnav_text: "#FFFFFF",
  sidebar_bg: "#FFFFFF",
  sidebar_text: "#6B7280",
  sidebar_accent_bg: "#162d4a",
  left_panel_bg: "#1e3a5f",
  left_panel_text: "#FFFFFF",
  footer_bg: "#FFFFFF",
  footer_text: "#6B7280",
  font_family: "Inter",
  font_size_base: "14",
  font_size_heading: "24",
  font_size_small: "12",
  font_weight_heading: "700",
  line_height: "1.5",
  card_bg: "#FFFFFF",
  card_text: "#1F2937",
  card_border: "#E5E7EB",
  card_radius: "16",
  card_shadow: "sm",
  card_padding: "24",
  content_heading_color: "#111827",
  content_text_color: "#374151",
  content_muted_color: "#9CA3AF",
  content_link_color: "#4F46E5",
  content_density: "comfortable",
  content_max_width: "1400",
  sidebar_width: "80",
  logo_url: "",
  favicon_url: "",
  status_success: "#16A34A",
  status_warning: "#D97706",
  status_danger: "#DC2626",
  status_info: "#2563EB",
  button_primary_bg: "#4F46E5",
  button_primary_text: "#FFFFFF",
  button_secondary_bg: "#F3F4F6",
  button_secondary_text: "#374151",
  button_danger_bg: "#DC2626",
  button_danger_text: "#FFFFFF",
  button_radius: "12",
  input_bg: "#FFFFFF",
  input_border: "#D1D5DB",
  input_focus_ring: "#4F46E5",
  input_radius: "8",
  input_placeholder: "#9CA3AF",
  table_header_bg: "#F9FAFB",
  table_header_text: "#374151",
  table_row_alt_bg: "#F9FAFB",
  table_row_hover_bg: "#EEF2FF",
  table_border: "#E5E7EB",
  animations_enabled: "true",
  animation_speed: "0.3",
  login_bg_color: "#1E293B",
  login_card_bg: "#FFFFFF",
  login_card_shadow: "lg",
  custom_css: "",
};

interface AppearanceSettingRow {
  key: string;
  value: string;
}

interface AppearanceAssetInsertInput {
  file: Express.Multer.File;
  schoolId: string;
  settingKey: "appearance_logo_url" | "appearance_favicon_url";
  userId: string;
}

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School context is required", 403);
  }

  return req.user.school_id;
}

async function getAppearanceRows(schoolId: string | null): Promise<AppearanceSettingRow[]> {
  return qAll<AppearanceSettingRow>(
    "SELECT key, value FROM settings WHERE school_id = ? AND key LIKE ?",
    [schoolId, "appearance_%"],
  );
}

async function buildAppearanceSettings(schoolId: string | null): Promise<AppearanceSettings> {
  const settings: AppearanceSettings = { ...DEFAULTS };

  for (const row of await getAppearanceRows(schoolId)) {
    const field = row.key.replace("appearance_", "");
    for (const key of appearanceSettingKeys) {
      if (key === field) {
        settings[key] = row.value;
        break;
      }
    }
  }

  return settings;
}

async function buildExportTheme(schoolId: string | null): Promise<AppearanceThemeExport> {
  const {
    logo_url: _logoUrl,
    favicon_url: _faviconUrl,
    ...theme
  } = await buildAppearanceSettings(schoolId);
  return theme;
}

async function upsertAppearanceSetting(
  schoolId: string,
  key: string,
  value: string,
  trx: typeof knex = knex,
): Promise<void> {
  await trx("settings")
    .insert({ key, value, school_id: schoolId })
    .onConflict(["key", "school_id"])
    .merge({ value });
}

async function persistAppearanceAsset(input: AppearanceAssetInsertInput): Promise<string> {
  const stored = await uploadMulterFile(input.file, "general");

  try {
    await knex.transaction(async (trx) => {
      await trx("uploaded_files").insert({
        id: uuidv4(),
        original_name: input.file.originalname,
        stored_name: stored.key.split("/").pop() ?? input.file.filename,
        mime_type: input.file.mimetype,
        size: input.file.size,
        category: "general",
        file_url: stored.url,
        storage_key: stored.key,
        uploaded_by: input.userId,
        school_id: input.schoolId,
        individual_account_id: null,
        owner_type: "school",
        owner_id: input.schoolId,
        thread_id: null,
        message_id: null,
        file_purpose: "general",
      });

      await upsertAppearanceSetting(input.schoolId, input.settingKey, stored.url, trx);
    });
  } catch (error) {
    try {
      await deleteFile(stored.key);
    } catch (cleanupError) {
      logger.warn("Appearance asset cleanup failed after metadata persistence error", {
        error: cleanupError instanceof Error ? cleanupError.message : String(cleanupError),
        storageKey: stored.key,
      });
    }
    throw error;
  }

  return stored.url;
}

router.get(
  "/",
  validate(appearanceReadSchema),
  catchAsync(async (req: AuthRequest, res: Response<AppearanceSettingsResponse>) => {
    res.json({
      status: "success",
      data: await buildAppearanceSettings(req.user.school_id ?? null),
    });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(appearanceSchema),
  catchAsync(async (req: AuthRequest, res: Response<AppearanceStatusResponse>) => {
    const schoolId = requireSchoolId(req);
    const body: AppearanceSettingsUpdatePayload = req.body;

    await knex.transaction(async (trx) => {
      for (const key of appearanceSettingKeys) {
        const value = body[key];
        if (typeof value === "string") {
          await upsertAppearanceSetting(schoolId, `appearance_${key}`, value, trx);
        }
      }
    });

    res.json({ status: "success" });
  }),
);

router.post(
  "/logo",
  restrictTo("admin"),
  validate(appearanceAssetUploadSchema),
  uploadAppearanceAsset.single("file"),
  catchAsync(async (req: AuthRequest, res: Response<AppearanceUploadResponse>) => {
    const schoolId = requireSchoolId(req);
    if (!req.file) {
      throw new AppError("No file uploaded", 400);
    }

    const allowedTypes = ["image/png", "image/jpeg", "image/svg+xml", "image/webp", "image/gif"];
    if (!allowedTypes.includes(req.file.mimetype)) {
      throw new AppError("Only PNG, JPG, SVG, WebP, and GIF images are allowed", 400);
    }

    const fileUrl = await persistAppearanceAsset({
      file: req.file,
      schoolId,
      settingKey: "appearance_logo_url",
      userId: req.user.id,
    });

    res.json({ status: "success", data: { url: fileUrl } });
  }),
);

router.post(
  "/favicon",
  restrictTo("admin"),
  validate(appearanceAssetUploadSchema),
  uploadAppearanceAsset.single("file"),
  catchAsync(async (req: AuthRequest, res: Response<AppearanceUploadResponse>) => {
    const schoolId = requireSchoolId(req);
    if (!req.file) {
      throw new AppError("No file uploaded", 400);
    }

    const allowedTypes = [
      "image/png",
      "image/x-icon",
      "image/vnd.microsoft.icon",
      "image/svg+xml",
      "image/webp",
    ];
    if (!allowedTypes.includes(req.file.mimetype)) {
      throw new AppError("Only PNG, ICO, SVG, and WebP images are allowed", 400);
    }

    const fileUrl = await persistAppearanceAsset({
      file: req.file,
      schoolId,
      settingKey: "appearance_favicon_url",
      userId: req.user.id,
    });

    res.json({ status: "success", data: { url: fileUrl } });
  }),
);

router.get(
  "/export",
  restrictTo("admin"),
  validate(appearanceExportSchema),
  catchAsync(async (req: AuthRequest, res: Response<AppearanceThemeExportResponse>) => {
    const schoolId = requireSchoolId(req);
    const theme = await buildExportTheme(schoolId);

    res.setHeader("Content-Type", "application/json");
    res.setHeader("Content-Disposition", `attachment; filename="theme-${Date.now()}.json"`);
    res.json({ status: "success", data: theme });
  }),
);

router.post(
  "/import",
  restrictTo("admin"),
  validate(appearanceImportSchema),
  catchAsync(async (req: AuthRequest, res: Response<AppearanceThemeImportResponse>) => {
    const schoolId = requireSchoolId(req);
    const incoming: AppearanceThemeImportPayload = req.body;

    let imported = 0;
    await knex.transaction(async (trx) => {
      for (const key of appearanceThemeImportKeys) {
        const value = incoming[key];
        if (typeof value === "string") {
          await upsertAppearanceSetting(schoolId, `appearance_${key}`, value, trx);
          imported++;
        }
      }
    });

    res.json({
      status: "success",
      data: await buildAppearanceSettings(schoolId),
      imported,
    });
  }),
);

router.delete(
  "/logo",
  restrictTo("admin"),
  validate(appearanceDeleteLogoSchema),
  catchAsync(async (req: AuthRequest, res: Response<AppearanceStatusResponse>) => {
    const schoolId = requireSchoolId(req);
    await qRun("DELETE FROM settings WHERE key = ? AND school_id = ?", [
      "appearance_logo_url",
      schoolId,
    ]);
    res.json({ status: "success" });
  }),
);

router.post(
  "/reset",
  restrictTo("admin"),
  validate(appearanceResetSchema),
  catchAsync(async (req: AuthRequest, res: Response<AppearanceSettingsResponse>) => {
    const schoolId = requireSchoolId(req);
    await qRun("DELETE FROM settings WHERE school_id = ? AND key LIKE ?", [
      schoolId,
      "appearance_%",
    ]);
    res.json({ status: "success", data: DEFAULTS });
  }),
);

export default router;
