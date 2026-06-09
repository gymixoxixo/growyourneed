import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("parent footer app platform wiring", () => {
  it("mounts the parent shell on the shared route-backed footer app platform", () => {
    const parentApp = read("apps/web/src/pages/parent/ParentApp.tsx");

    expect(parentApp).toContain("<RightSidebarRail");
    expect(parentApp).toContain("<NotificationDrawer");
    expect(parentApp).toContain('createFooterAppPlatform("parent")');
    expect(parentApp).toContain('useUpdateAnyFooterAppPreference("parent")');
    expect(parentApp).toContain("<FooterAppsPanel");
    expect(parentApp).toContain("FooterAppWindowFrame");
    expect(parentApp).toContain('path="/p/apps/:appId"');
    expect(parentApp).toContain('path="/p/apps/:appId/:tabId"');
    expect(parentApp).not.toContain("ParentFooterAppsPanel");
    expect(parentApp).not.toContain("gamification");
    expect(parentApp).not.toContain("leisure");
    expect(parentApp).not.toContain("lifestyle");
  });

  it("documents parent as a shared footer app role", () => {
    const docs = read("docs/FOOTER_APPS.md");
    const sharedContracts = read("shared/footer-apps.ts");
    const platform = read("apps/web/src/footer-apps/platform.tsx");

    expect(docs).toContain("- `Individual`");
    expect(docs).toContain("- `Provider`");
    expect(docs).toContain("- `Teacher`");
    expect(docs).toContain("- `Student`");
    expect(docs).toContain("- `Parent`");
    expect(docs).toContain("- school `Admin`");
    expect(docs).toContain("/p/apps/:appId/:tabId");

    expect(sharedContracts).toContain('"parent"');
    expect(platform).toContain("parent:");
    expect(platform).toContain('routePrefix: "/p"');
  });

  it("removes the old parent-only static preview panel", () => {
    expect(fs.existsSync(path.join(root, "apps/web/src/pages/parent/FooterAppsPanel.tsx"))).toBe(
      false,
    );
  });
});
