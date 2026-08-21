import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("parent profile auth-session wires", () => {
  it("syncs successful parent profile updates into the shared auth session", () => {
    const hook = read("apps/web/src/hooks/parent/useParentProfile.ts");
    const route = read("backend/routes/parent/profile.ts");

    expect(hook).toContain("../../../shared/parent-profile");
    expect(hook).toContain("ParentProfileResponse");
    expect(hook).toContain("PARENT_PROFILE_QUERY_KEY");
    expect(hook).toContain("buildParentProfileAuthUserPatch");
    expect(hook).toContain("syncParentProfileAuthSession");
    expect(hook).toContain("mergeStoredUser");
    expect(hook).toContain("queryClient.setQueryData");
    expect(hook).toContain("syncParentProfileAuthSession(profile)");
    expect(hook).toContain('"/parent/profile"');
    expect(route).toContain("../../../shared/parent-profile");
    expect(route).toContain("validate(profileReadSchema)");
    expect(route).toContain("profileUpdateSchema.parse");
    expect(route).toContain("normalizeNullableText");
    expect(route).toContain("updates.join");
    expect(route).toContain('restrictTo("parent")');
    expect(route).toContain("role = 'parent'");
    expect(route).not.toContain("COALESCE");
  });
});
