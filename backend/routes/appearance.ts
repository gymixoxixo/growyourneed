import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { uploadGeneral } from "../middleware/upload";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { appearanceSchema } from "../validations";

const router = Router();
router.use(protect);

// ── Default appearance settings ────────────────────────────
const DEFAULTS: Record<string, string> = {
  // Theme
  theme: "light",
  primary_color: "#4F46E5",
  page_bg: "#F4F5F7",
  border_radius: "16",
  // Layout areas — backgrounds & text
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
  // Typography
  font_family: "Inter",
  font_size_base: "14",
  font_size_heading: "24",
  font_size_small: "12",
  font_weight_heading: "700",
  line_height: "1.5",
  // Content cards
  card_bg: "#FFFFFF",
  card_text: "#1F2937",
  card_border: "#E5E7EB",
  card_radius: "16",
  card_shadow: "sm",
  card_padding: "24",
  // Content text colors
  content_heading_color: "#111827",
  content_text_color: "#374151",
  content_muted_color: "#9CA3AF",
  content_link_color: "#4F46E5",
  // Layout
  content_density: "comfortable",
  content_max_width: "1400",
  sidebar_width: "80",
  // Branding
  logo_url: "",
  favicon_url: "",
  // Status colors
  status_success: "#16A34A",
  status_warning: "#D97706",
  status_danger: "#DC2626",
  status_info: "#2563EB",
  // Buttons
  button_primary_bg: "#4F46E5",
  button_primary_text: "#FFFFFF",
  button_secondary_bg: "#F3F4F6",
  button_secondary_text: "#374151",
  button_danger_bg: "#DC2626",
  button_danger_text: "#FFFFFF",
  button_radius: "12",
  // Inputs
  input_bg: "#FFFFFF",
  input_border: "#D1D5DB",
  input_focus_ring: "#4F46E5",
  input_radius: "8",
  input_placeholder: "#9CA3AF",
  // Tables
  table_header_bg: "#F9FAFB",
  table_header_text: "#374151",
  table_row_alt_bg: "#F9FAFB",
  table_row_hover_bg: "#EEF2FF",
  table_border: "#E5E7EB",
  // Animation
  animations_enabled: "true",
  animation_speed: "0.3",
  // Login page
  login_bg_color: "#1E293B",
  login_card_bg: "#FFFFFF",
  login_card_shadow: "lg",
  // Custom CSS
  custom_css: "",
};

// ── GET /  — return all appearance settings  ───────────────
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const rows = db
      .prepare(
        "SELECT key, value FROM settings WHERE school_id = ? AND key LIKE ?",
      )
      .all(req.user.school_id, "appearance_%") as {
      key: string;
      value: string;
    }[];

    const settings: Record<string, string> = { ...DEFAULTS };
    rows.forEach((row) => {
      const field = row.key.replace("appearance_", "");
      settings[field] = row.value;
    });

    res.json({ status: "success", data: settings });
  }),
);

// ── POST /  — bulk-save appearance settings  ───────────────
router.post(
  "/",
  restrictTo("admin"),
  validate(appearanceSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const allowed = Object.keys(DEFAULTS);
    const stmt = db.prepare(
      "INSERT OR REPLACE INTO settings (key, value, school_id) VALUES (?, ?, ?)",
    );

    const save = db.transaction(() => {
      Object.entries(req.body).forEach(([key, value]) => {
        if (allowed.includes(key)) {
          stmt.run(`appearance_${key}`, String(value), req.user.school_id);
        }
      });
    });
    save();

    res.json({ status: "success" });
  }),
);

// ── POST /logo  — upload school logo  ──────────────────────
router.post(
  "/logo",
  restrictTo("admin"),
  uploadGeneral.single("file"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    if (!req.file) throw new AppError("No file uploaded", 400);

    const allowedTypes = [
      "image/png",
      "image/jpeg",
      "image/svg+xml",
      "image/webp",
      "image/gif",
    ];
    if (!allowedTypes.includes(req.file.mimetype)) {
      throw new AppError(
        "Only PNG, JPG, SVG, WebP, and GIF images are allowed",
        400,
      );
    }

    const fileUrl = `/uploads/general/${req.file.filename}`;

    // Store in uploaded_files table
    const id = uuidv4();
    db.prepare(
      "INSERT INTO uploaded_files (id, original_name, stored_name, mime_type, size, category, file_url, uploaded_by, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      req.file.originalname,
      req.file.filename,
      req.file.mimetype,
      req.file.size,
      "logo",
      fileUrl,
      req.user.id,
      req.user.school_id,
    );

    // Save as appearance setting
    db.prepare(
      "INSERT OR REPLACE INTO settings (key, value, school_id) VALUES (?, ?, ?)",
    ).run("appearance_logo_url", fileUrl, req.user.school_id);

    res.json({ status: "success", data: { url: fileUrl } });
  }),
);

// ── POST /favicon  — upload favicon  ───────────────────────
router.post(
  "/favicon",
  restrictTo("admin"),
  uploadGeneral.single("file"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    if (!req.file) throw new AppError("No file uploaded", 400);

    const allowedTypes = [
      "image/png",
      "image/x-icon",
      "image/svg+xml",
      "image/webp",
    ];
    if (!allowedTypes.includes(req.file.mimetype)) {
      throw new AppError(
        "Only PNG, ICO, SVG, and WebP images are allowed",
        400,
      );
    }

    const fileUrl = `/uploads/general/${req.file.filename}`;

    const id = uuidv4();
    db.prepare(
      "INSERT INTO uploaded_files (id, original_name, stored_name, mime_type, size, category, file_url, uploaded_by, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      req.file.originalname,
      req.file.filename,
      req.file.mimetype,
      req.file.size,
      "favicon",
      fileUrl,
      req.user.id,
      req.user.school_id,
    );

    db.prepare(
      "INSERT OR REPLACE INTO settings (key, value, school_id) VALUES (?, ?, ?)",
    ).run("appearance_favicon_url", fileUrl, req.user.school_id);

    res.json({ status: "success", data: { url: fileUrl } });
  }),
);

// ── GET /export  — export theme as JSON  ───────────────────
router.get(
  "/export",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const rows = db
      .prepare(
        "SELECT key, value FROM settings WHERE school_id = ? AND key LIKE ?",
      )
      .all(req.user.school_id, "appearance_%") as {
      key: string;
      value: string;
    }[];

    const theme: Record<string, string> = { ...DEFAULTS };
    rows.forEach((row) => {
      const field = row.key.replace("appearance_", "");
      theme[field] = row.value;
    });

    // Strip branding URLs — not portable across schools
    delete theme.logo_url;
    delete theme.favicon_url;

    res.setHeader("Content-Type", "application/json");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="theme-${Date.now()}.json"`,
    );
    res.json({ status: "success", data: theme });
  }),
);

// ── POST /import  — import theme from JSON  ────────────────
router.post(
  "/import",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const incoming = req.body as Record<string, unknown>;
    if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) {
      throw new AppError("Invalid theme format — expected a JSON object", 400);
    }

    const allowed = Object.keys(DEFAULTS);
    // Never allow importing branding paths or custom_css > 10KB
    const skipKeys = ["logo_url", "favicon_url"];
    const stmt = db.prepare(
      "INSERT OR REPLACE INTO settings (key, value, school_id) VALUES (?, ?, ?)",
    );

    let imported = 0;
    const save = db.transaction(() => {
      Object.entries(incoming).forEach(([key, value]) => {
        if (
          allowed.includes(key) &&
          !skipKeys.includes(key) &&
          typeof value === "string" &&
          value.length <= 10000
        ) {
          stmt.run(`appearance_${key}`, value, req.user.school_id);
          imported++;
        }
      });
    });
    save();

    // Return the merged settings
    const rows = db
      .prepare(
        "SELECT key, value FROM settings WHERE school_id = ? AND key LIKE ?",
      )
      .all(req.user.school_id, "appearance_%") as {
      key: string;
      value: string;
    }[];
    const settings: Record<string, string> = { ...DEFAULTS };
    rows.forEach((row) => {
      const field = row.key.replace("appearance_", "");
      settings[field] = row.value;
    });

    res.json({ status: "success", data: settings, imported });
  }),
);

// ── DELETE /logo  — remove logo  ───────────────────────────
router.delete(
  "/logo",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    db.prepare("DELETE FROM settings WHERE key = ? AND school_id = ?").run(
      "appearance_logo_url",
      req.user.school_id,
    );
    res.json({ status: "success" });
  }),
);

// ── POST /reset  — reset all to defaults  ─────────────────
router.post(
  "/reset",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    db.prepare("DELETE FROM settings WHERE school_id = ? AND key LIKE ?").run(
      req.user.school_id,
      "appearance_%",
    );
    res.json({ status: "success", data: DEFAULTS });
  }),
);

export default router;
