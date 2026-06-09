import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin settings wires", () => {
  it("types security settings hooks from shared envelopes without unsafe casts", () => {
    const shared = read("shared/school-settings.ts");
    const hook = read("apps/web/src/hooks/admin-school/useSettings.ts");

    expect(shared).toContain("SchoolSecuritySettings");
    expect(shared).toContain("SchoolSecuritySettingsResponse");
    expect(shared).toContain("SchoolUserPreferencesResponse");
    expect(shared).toContain("SchoolLoginHistoryResponse");

    expect(hook).toContain("../../../shared/school-settings");
    expect(hook).toContain("SchoolSecuritySettingsResponse");
    expect(hook).toContain("SchoolUserPreferencesResponse");
    expect(hook).toContain("SchoolLoginHistoryResponse");
    expect(hook).toContain("PlatformSuccessResponse<SessionRegistryEntry[]>");
    expect(hook).toContain('"/settings/security"');
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("data.data as");
    expect(hook).not.toContain("response.data as SecuritySettings");
    expect(hook).not.toContain("SessionRegistryEntry[];");
    expect(hook).not.toContain("Ã¢");
  });

  it("hardens school-admin security settings while preserving user sessions", () => {
    const route = read("backend/routes/security.ts");
    const settingsService = read("backend/services/school-settings.ts");
    const validations = read("backend/validations/index.ts");
    const securityValidationStart = validations.indexOf("const securitySettingsEmptyParamsSchema");
    const securityValidationEnd = validations.indexOf(
      "const approvalEmptyParamsSchema",
      securityValidationStart,
    );
    const securityValidationBlock = validations.slice(
      securityValidationStart,
      securityValidationEnd,
    );

    expect(route).toContain("router.use(protect)");
    expect(route).toContain('restrictTo("admin")');
    expect(route).toContain("School context is required");
    expect(route).toContain("validate(securitySettingsReadSchema)");
    expect(route).toContain("validate(securitySettingsSchema)");
    expect(route).toContain("validate(securityLoginHistoryReadSchema)");
    expect(route).toContain("validate(securitySessionListSchema)");
    expect(route).toContain("validate(securitySessionIdSchema)");
    expect(route).toContain("const policy = await getSecurityPolicyForSchool(schoolId)");
    expect(route).toContain("listScopeSessions(req.user, req.sessionId)");
    expect(route).not.toContain("getSecurityPolicy(req.user.school_id)");
    expect(route).not.toContain("INSERT OR REPLACE INTO settings");
    expect(route).not.toContain("db.prepare(");
    expect(settingsService).toContain('onConflict(["key", "school_id"])');
    expect(settingsService).toContain("ESCAPE");

    expect(securityValidationBlock).toContain("export const securitySettingsReadSchema");
    expect(securityValidationBlock).toContain("export const securityLoginHistoryReadSchema");
    expect(securityValidationBlock).toContain("export const securitySessionListSchema");
    expect(securityValidationBlock).toContain("export const securitySessionIdSchema");
    expect(securityValidationBlock).toContain("At least one security setting is required");
    expect(securityValidationBlock).toContain("z.boolean().optional()");
    expect(securityValidationBlock).not.toContain("z.coerce.boolean()");
  });

  it("uses the shared school-settings service for settings routes", () => {
    for (const routePath of [
      "backend/routes/general.ts",
      "backend/routes/localization.ts",
      "backend/routes/security.ts",
      "backend/routes/system.ts",
    ]) {
      const route = read(routePath);
      expect(route).toContain("../services/school-settings");
      expect(route).not.toContain("INSERT OR REPLACE INTO settings");
      expect(route).not.toContain("db.prepare(");
    }
  });
});
