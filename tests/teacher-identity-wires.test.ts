import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("teacher identity wires", () => {
  it("keeps the teacher shell profile menu on the backend profile hook", () => {
    const app = read("apps/web/src/pages/teacher/TeacherApp.tsx");
    const hook = read("apps/web/src/hooks/teacher/useTeacherProfile.ts");
    const jsonParseCall = ["JSON", "parse"].join(".");

    expect(app).toContain("useTeacherProfile");
    expect(app).toContain("shellProfile?.name");
    expect(app).toContain("shellProfile?.email");
    expect(app).toContain("userEmail");
    expect(app).toContain("userInitials");
    expect(app).not.toContain('localStorage.getItem("user")');
    expect(app).not.toContain(jsonParseCall);
    expect(hook).toContain('apiClient.get<TeacherProfileResponse>("/teacher/profile")');
    expect(hook).toContain("localProfile");
  });

  it("keeps the Today greeting on the typed teacher profile contract", () => {
    const today = read("apps/web/src/pages/teacher/Today/index.tsx");
    const jsonParseCall = ["JSON", "parse"].join(".");

    expect(today).toContain("useTeacherProfile");
    expect(today).toContain("profile?.name");
    expect(today).toContain("profile?.email");
    expect(today).toContain("teacherFirstName");
    expect(today).not.toContain('localStorage.getItem("user")');
    expect(today).not.toContain(jsonParseCall);
  });
});
