import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string): string {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin profile wires", () => {
  it("shares account profile contracts across auth routes and admin hooks", () => {
    const shared = read("shared/account-profile.ts");
    const authRoute = read("backend/routes/auth.ts");
    const validations = read("backend/validations/index.ts");
    const hooks = read("apps/web/src/hooks/admin-school/useSettings.ts");

    expect(shared).toContain("AccountProfile");
    expect(shared).toContain("AccountProfileStats");
    expect(shared).toContain("AccountProfileUpdatePayload");
    expect(shared).toContain("AvatarUploadResponse");

    expect(authRoute).toContain("AccountProfileResponse");
    expect(authRoute).toContain("AccountProfileStatsResponse");
    expect(authRoute).toContain("validate(profileReadSchema)");
    expect(authRoute).toContain("validate(profileStatsSchema)");
    expect(authRoute).toContain("COALESCE(email_verified, 0) AS email_verified");
    expect(authRoute).toContain("updated_at");
    expect(authRoute).toContain("parseDatabaseTimestampMs(createdAt)");
    expect(authRoute).toContain("getSchoolAssignmentCompletionRate");
    expect(authRoute).not.toContain("julianday('now')");

    expect(validations).toContain("export const profileReadSchema");
    expect(validations).toContain("export const profileStatsSchema");
    expect(validations).toContain("export const profileUpdateSchema");
    expect(validations).toContain(".strict()");

    expect(hooks).toContain("AccountProfileResponse");
    expect(hooks).toContain("useProfileStats");
    expect(hooks).toContain("useUpdateProfile");
    expect(hooks).toContain("useUploadProfileAvatar");
    expect(hooks).toContain("mergeStoredUser(profile)");
    expect(hooks).toContain('"/uploads/avatars"');
    expect(hooks).toContain('"/auth/me"');
    expect(hooks).not.toContain("interface AdminProfile");
  });

  it("keeps admin profile pages hook-backed with no direct auth API calls", () => {
    const profilePage = read("apps/web/src/pages/admin-school/Profile.tsx");
    const generalPage = read("apps/web/src/pages/admin-school/SettingsPage/General/index.tsx");

    for (const source of [profilePage, generalPage]) {
      expect(source).toContain("useProfile");
      expect(source).toContain("useUpdateProfile");
      expect(source).toContain("useUploadProfileAvatar");
      expect(source).not.toContain("apiClient");
      expect(source).not.toContain("localStorage");
      expect(source).not.toContain("useQuery(");
      expect(source).not.toContain("useMutation(");
      expect(source).not.toContain("Deactivate Account");
      expect(source).not.toContain("All Systems Online");
      expect(source).not.toContain("Just now");
    }

    expect(profilePage).toContain("useProfileStats");
    expect(profilePage).toContain("formatProfileDate(user?.updated_at)");
    expect(profilePage).toContain("user?.email_verified");
    expect(generalPage).toContain("profile?.email_verified");
  });
});
