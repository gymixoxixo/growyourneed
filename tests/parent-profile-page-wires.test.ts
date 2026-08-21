import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("parent profile page wires", () => {
  it("exposes the route-backed parent notification preferences tab", () => {
    const app = read("apps/web/src/pages/parent/ParentApp.tsx");
    const page = read("apps/web/src/pages/parent/Profile/index.tsx");

    expect(app).toContain('{ icon: Bell, label: "Notifications", key: "notifications" }');
    expect(page).toContain("notifications: NotificationPreferences");
    expect(page).toContain('navigate("/p/profile/my-profile"');
  });

  it("normalizes profile form values before mutation and exposes retryable read errors", () => {
    const page = read("apps/web/src/pages/parent/Profile/index.tsx");
    const myProfile = page.slice(
      page.indexOf("function MyProfile()"),
      page.indexOf("interface PrefToggleProps"),
    );

    expect(page).toContain("interface ParentProfileFormValues");
    expect(page).toContain("toParentProfilePayload");
    expect(page).toContain("phone: form.phone.trim() || null");
    expect(myProfile).toContain("useTranslation()");
    expect(myProfile).toContain("updateProfile.mutate(toParentProfilePayload(form)");
    expect(myProfile).toContain("isError");
    expect(myProfile).toContain("refetch");
    expect(myProfile).toContain("parent.profile.profileUnavailable");
    expect(myProfile).toContain("disabled={updateProfile.isPending}");
    expect(myProfile).not.toContain("const { mutate: update, isPending }");
    expect(myProfile).not.toContain('toast.success("');
    expect(myProfile).not.toContain('toast.error("');
    expect(myProfile).not.toContain("profile?.");
  });
});
