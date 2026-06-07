import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin settings wires", () => {
  it("types security settings hooks from shared envelopes without unsafe casts", () => {
    const shared = read("shared/school-settings.ts");
    const hook = read("src/hooks/admin-school/useSettings.ts");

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
    expect(hook).not.toContain("â");
  });

  it("hardens school-admin security settings while preserving user sessions", () => {
    const route = read("backend/routes/security.ts");
    const validations = read("backend/validations/index.ts");
    const securityValidationStart = validations.indexOf(
      "const securitySettingsEmptyParamsSchema",
    );
    const securityValidationEnd = validations.indexOf(
      "const approvalEmptyParamsSchema",
      securityValidationStart,
    );
    const securityValidationBlock = validations.slice(
      securityValidationStart,
      securityValidationEnd,
    );

    expect(route).toContain('router.use(protect)');
    expect(route).toContain('restrictTo("admin")');
    expect(route).toContain("School context is required");
    expect(route).toContain("validate(securitySettingsReadSchema)");
    expect(route).toContain("validate(securitySettingsSchema)");
    expect(route).toContain("validate(securityLoginHistoryReadSchema)");
    expect(route).toContain("validate(securitySessionListSchema)");
    expect(route).toContain("validate(securitySessionIdSchema)");
    expect(route).toContain('res.json({ status: "success", data: getSecurityPolicy(schoolId) })');
    expect(route).toContain("listScopeSessions(req.user, req.sessionId)");
    expect(route).not.toContain("getSecurityPolicy(req.user.school_id)");

    expect(securityValidationBlock).toContain(
      "export const securitySettingsReadSchema",
    );
    expect(securityValidationBlock).toContain(
      "export const securityLoginHistoryReadSchema",
    );
    expect(securityValidationBlock).toContain(
      "export const securitySessionListSchema",
    );
    expect(securityValidationBlock).toContain(
      "export const securitySessionIdSchema",
    );
    expect(securityValidationBlock).toContain(
      "At least one security setting is required",
    );
    expect(securityValidationBlock).toContain("z.boolean().optional()");
    expect(securityValidationBlock).not.toContain("z.coerce.boolean()");
  });
});
