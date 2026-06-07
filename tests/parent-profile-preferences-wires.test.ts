import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("parent profile preference wires", () => {
  it("keeps the shared parent preference contract explicit", () => {
    const contract = read("shared/parent-preferences.ts");
    const validations = read("backend/validations/index.ts");
    const route = read("backend/routes/user-preferences.ts");

    expect(contract).toContain("interface ParentPreferences");
    expect(contract).toContain("interface ParentNotificationPreferences");
    expect(contract).toContain("parentPreferenceDefaults");
    expect(contract).toContain("parentNotificationPreferenceDefaults");
    expect(validations).toContain("parentPreferencesDataSchema");
    expect(validations).toContain("parentPreferencesStoredSchema");
    expect(validations).toContain("parentNotificationPreferencesDataSchema");
    expect(validations).toContain("parentNotificationPreferencesStoredSchema");
    expect(route).toContain("normalizeParentPreferences");
    expect(route).toContain("normalizeParentNotificationPreferences");
    expect(route).toContain('category === "parent_preferences"');
    expect(route).toContain('category === "parent_notifications"');
    expect(route).toContain("Stored parent preferences are malformed");
    expect(route).toContain(
      "Stored parent notification preferences are malformed",
    );
  });

  it("uses a parent-named hook on the existing user-preferences API", () => {
    const hook = read("src/hooks/parent/useParentPreferences.ts");
    const barrel = read("src/hooks/parent/index.ts");

    expect(hook).toContain("ParentPreferences");
    expect(hook).toContain("ParentNotificationPreferences");
    expect(hook).toContain("PARENT_PREFERENCES_QUERY_KEY");
    expect(hook).toContain("PARENT_NOTIFICATION_PREFERENCES_QUERY_KEY");
    expect(hook).toContain(
      '"/user-preferences/parent_preferences"',
    );
    expect(hook).toContain(
      '"/user-preferences/parent_notifications"',
    );
    expect(hook).toContain("UserPreferenceResponse");
    expect(hook).toContain("UserPreferenceUpdateResponse");
    expect(hook).toContain("parentPreferenceDefaults");
    expect(hook).toContain("parentNotificationPreferenceDefaults");
    expect(barrel).toContain('export * from "./useParentPreferences"');
  });

  it("removes browser-only parent preference persistence from the profile page", () => {
    const profile = read("src/pages/parent/Profile/index.tsx");
    const browserStorageApi = ["local", "Storage"].join("");

    expect(profile).toContain("useParentPreferences");
    expect(profile).toContain("useUpdateParentPreferences");
    expect(profile).toContain("useParentNotificationPreferences");
    expect(profile).toContain("useUpdateParentNotificationPreferences");
    expect(profile).toContain("updatePreferences.mutate");
    expect(profile).toContain("NotificationPreferences");
    expect(profile).toContain("Preferences are unavailable");
    expect(profile).toContain("Notification preferences are unavailable");
    expect(profile).toContain("parent.profile.preferenceSaved");
    expect(profile).toContain("parent.profile.notificationPreferenceSaved");
    expect(profile).toContain("notifications: NotificationPreferences");
    expect(profile).not.toContain(browserStorageApi);
    expect(profile).not.toContain("PREFS_KEY");
    expect(profile).not.toContain("loadParentPrefs");
    expect(profile).not.toContain("persistParentPrefs");
  });
});
