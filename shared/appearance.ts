export interface AppearanceSettings {
  theme: string;
  primary_color: string;
  page_bg: string;
  border_radius: string;
  header_bg: string;
  header_text: string;
  subnav_bg: string;
  subnav_text: string;
  sidebar_bg: string;
  sidebar_text: string;
  sidebar_accent_bg: string;
  left_panel_bg: string;
  left_panel_text: string;
  footer_bg: string;
  footer_text: string;
  font_family: string;
  font_size_base: string;
  font_size_heading: string;
  font_size_small: string;
  font_weight_heading: string;
  line_height: string;
  card_bg: string;
  card_text: string;
  card_border: string;
  card_radius: string;
  card_shadow: string;
  card_padding: string;
  content_heading_color: string;
  content_text_color: string;
  content_muted_color: string;
  content_link_color: string;
  content_density: string;
  content_max_width: string;
  sidebar_width: string;
  logo_url: string;
  favicon_url: string;
  status_success: string;
  status_warning: string;
  status_danger: string;
  status_info: string;
  button_primary_bg: string;
  button_primary_text: string;
  button_secondary_bg: string;
  button_secondary_text: string;
  button_danger_bg: string;
  button_danger_text: string;
  button_radius: string;
  input_bg: string;
  input_border: string;
  input_focus_ring: string;
  input_radius: string;
  input_placeholder: string;
  table_header_bg: string;
  table_header_text: string;
  table_row_alt_bg: string;
  table_row_hover_bg: string;
  table_border: string;
  animations_enabled: string;
  animation_speed: string;
  login_bg_color: string;
  login_card_bg: string;
  login_card_shadow: string;
  custom_css: string;
}

export const appearanceSettingKeys = [
  "theme",
  "primary_color",
  "page_bg",
  "border_radius",
  "header_bg",
  "header_text",
  "subnav_bg",
  "subnav_text",
  "sidebar_bg",
  "sidebar_text",
  "sidebar_accent_bg",
  "left_panel_bg",
  "left_panel_text",
  "footer_bg",
  "footer_text",
  "font_family",
  "font_size_base",
  "font_size_heading",
  "font_size_small",
  "font_weight_heading",
  "line_height",
  "card_bg",
  "card_text",
  "card_border",
  "card_radius",
  "card_shadow",
  "card_padding",
  "content_heading_color",
  "content_text_color",
  "content_muted_color",
  "content_link_color",
  "content_density",
  "content_max_width",
  "sidebar_width",
  "logo_url",
  "favicon_url",
  "status_success",
  "status_warning",
  "status_danger",
  "status_info",
  "button_primary_bg",
  "button_primary_text",
  "button_secondary_bg",
  "button_secondary_text",
  "button_danger_bg",
  "button_danger_text",
  "button_radius",
  "input_bg",
  "input_border",
  "input_focus_ring",
  "input_radius",
  "input_placeholder",
  "table_header_bg",
  "table_header_text",
  "table_row_alt_bg",
  "table_row_hover_bg",
  "table_border",
  "animations_enabled",
  "animation_speed",
  "login_bg_color",
  "login_card_bg",
  "login_card_shadow",
  "custom_css",
] as const;

export const appearanceThemeImportKeys = [
  "theme",
  "primary_color",
  "page_bg",
  "border_radius",
  "header_bg",
  "header_text",
  "subnav_bg",
  "subnav_text",
  "sidebar_bg",
  "sidebar_text",
  "sidebar_accent_bg",
  "left_panel_bg",
  "left_panel_text",
  "footer_bg",
  "footer_text",
  "font_family",
  "font_size_base",
  "font_size_heading",
  "font_size_small",
  "font_weight_heading",
  "line_height",
  "card_bg",
  "card_text",
  "card_border",
  "card_radius",
  "card_shadow",
  "card_padding",
  "content_heading_color",
  "content_text_color",
  "content_muted_color",
  "content_link_color",
  "content_density",
  "content_max_width",
  "sidebar_width",
  "status_success",
  "status_warning",
  "status_danger",
  "status_info",
  "button_primary_bg",
  "button_primary_text",
  "button_secondary_bg",
  "button_secondary_text",
  "button_danger_bg",
  "button_danger_text",
  "button_radius",
  "input_bg",
  "input_border",
  "input_focus_ring",
  "input_radius",
  "input_placeholder",
  "table_header_bg",
  "table_header_text",
  "table_row_alt_bg",
  "table_row_hover_bg",
  "table_border",
  "animations_enabled",
  "animation_speed",
  "login_bg_color",
  "login_card_bg",
  "login_card_shadow",
  "custom_css",
] as const;

export type AppearanceSettingKey = (typeof appearanceSettingKeys)[number];
export type AppearanceThemeImportKey =
  (typeof appearanceThemeImportKeys)[number];

export type AppearanceSettingsUpdatePayload = Partial<
  Record<AppearanceSettingKey, string>
>;

export type AppearanceThemeImportPayload = Partial<
  Record<AppearanceThemeImportKey, string>
>;

export interface AppearanceSettingsResponse {
  status: "success";
  data: AppearanceSettings;
}

export interface AppearanceUploadResult {
  url: string;
}

export interface AppearanceUploadResponse {
  status: "success";
  data: AppearanceUploadResult;
}

export type AppearanceThemeExport = Pick<
  AppearanceSettings,
  AppearanceThemeImportKey
>;

export interface AppearanceThemeExportResponse {
  status: "success";
  data: AppearanceThemeExport;
}

export interface AppearanceThemeExportDownloadResult {
  filename: string;
}

export interface AppearanceThemeImportResponse {
  status: "success";
  data: AppearanceSettings;
  imported: number;
}

export interface AppearanceStatusResponse {
  status: "success";
}
