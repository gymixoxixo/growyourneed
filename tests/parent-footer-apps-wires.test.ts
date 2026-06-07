import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("parent footer app platform wiring", () => {
  it("keeps the parent shell out of the unsupported footer app platform fork", () => {
    const parentApp = read("src/pages/parent/ParentApp.tsx");

    expect(parentApp).toContain("<RightSidebarRail");
    expect(parentApp).toContain("<NotificationDrawer");
    expect(parentApp).not.toContain("ParentFooterAppsPanel");
    expect(parentApp).not.toContain("useFooterAppManager");
    expect(parentApp).not.toContain("FooterAppWindowFrame");
    expect(parentApp).not.toContain("ActionToolbar");
    expect(parentApp).not.toContain("gamification");
    expect(parentApp).not.toContain("leisure");
    expect(parentApp).not.toContain("lifestyle");
    expect(parentApp).not.toContain("/p/apps");
  });

  it("keeps shared footer app support limited to documented route-backed roles", () => {
    const docs = read("docs/FOOTER_APPS.md");
    const sharedContracts = read("shared/footer-apps.ts");
    const platform = read("src/footer-apps/platform.tsx");

    expect(docs).toContain("- `Individual`");
    expect(docs).toContain("- `Provider`");
    expect(docs).toContain("- `Teacher`");
    expect(docs).toContain("- `Student`");
    expect(docs).toContain("- school `Admin`");
    expect(docs).not.toContain("- `Parent`");
    expect(docs).not.toContain("/api/parent/apps");

    expect(sharedContracts).not.toContain('"parent"');
    expect(platform).not.toContain('"parent"');
    expect(platform).not.toContain('routePrefix: "/p"');
  });

  it("removes the old parent-only static preview panel", () => {
    expect(
      fs.existsSync(path.join(root, "src/pages/parent/FooterAppsPanel.tsx")),
    ).toBe(false);
  });
});
