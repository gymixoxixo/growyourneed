import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string): string {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin plugins wires", () => {
  it("shares plugin API contracts through route and hooks", () => {
    const shared = read("shared/plugins.ts");
    const route = read("backend/routes/plugins.ts");
    const hook = read("apps/web/src/hooks/admin-school/usePlugins.ts");

    expect(shared).toContain("PluginSuccessResponse");
    expect(shared).toContain("PluginListResponse");
    expect(shared).toContain("PluginToggleApiResponse");
    expect(shared).toContain("ToggleAdminPluginPayload");

    expect(route).toContain("PluginListResponse");
    expect(route).toContain("PluginToggleApiResponse");
    expect(route).toContain("validate(pluginListSchema)");
    expect(route).toContain("validate(pluginToggleSchema)");
    expect(route).toContain("School context is required");
    expect(route).toContain('message: "Plugin not found"');

    expect(hook).toContain("PluginListResponse");
    expect(hook).toContain("PluginToggleApiResponse");
    expect(hook).toContain("ToggleAdminPluginPayload");
    expect(hook).not.toContain("interface ApiSuccessResponse");
    expect(hook).not.toContain('status: "success";');
  });

  it("strictly validates plugin list and toggle requests", () => {
    const validations = read("backend/validations/index.ts");
    const start = validations.indexOf("const pluginEmptyParamsSchema");
    const end = validations.indexOf("const analyticsEventNames", start);
    const block = validations.slice(start, end);

    expect(block).toContain("export const pluginListSchema");
    expect(block).toContain("export const pluginToggleSchema");
    expect(block).toContain("pluginEmptyQuerySchema");
    expect(block).toContain("pluginIdPattern");
    expect(block).toContain("active: z.boolean()");
    expect(block).toContain(".strict()");
  });

  it("keeps plugin page actions accessible and state-backed", () => {
    const page = read("apps/web/src/pages/admin-school/SettingsPage/Plugins.tsx");

    expect(page).toContain("aria-label={`${actionLabel}: ${plugin.name}`}");
    expect(page).toContain("title={actionLabel}");
    expect(page).toContain("onRetry={() => void refetch()}");
    expect(page).toContain("togglingPluginId === plugin.id");
    expect(page).not.toContain("apiClient.");
  });
});
