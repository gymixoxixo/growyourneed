import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("parent auth session wires", () => {
  it("uses the shared auth session for parent shell and dashboard identity", () => {
    const shell = read("apps/web/src/pages/parent/ParentApp.tsx");
    const dashboard = read("apps/web/src/pages/parent/Dashboard/index.tsx");
    const authSession = read("apps/web/src/lib/auth-session.tsx");

    expect(authSession).toContain("export function useAuthSession");
    expect(shell).toContain("useAuthSession");
    expect(shell).toContain("const { user } = useAuthSession()");
    expect(shell).toContain('user.name || user.email || "Parent"');
    expect(dashboard).toContain("useAuthSession");
    expect(dashboard).toContain("const { user } = useAuthSession()");
    expect(dashboard).toContain("user.name?.trim()");

    for (const source of [shell, dashboard]) {
      expect(source).not.toContain('localStorage.getItem("user")');
      expect(source).not.toContain("JSON.parse(localStorage");
      expect(source).not.toContain("readStoredUser()");
    }
  });
});
