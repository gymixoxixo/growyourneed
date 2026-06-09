import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string): string {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin gamification wires", () => {
  it("defines shared gamification contracts and legacy type aliases", () => {
    const shared = read("shared/admin-gamification.ts");
    const srcTypes = read("apps/web/src/types/index.ts");

    expect(shared).toContain("AdminGamificationSuccessResponse");
    expect(shared).toContain("AdminGamificationSummary");
    expect(shared).toContain("AdminGamificationSummaryResponse");
    expect(shared).toContain("AdminGamificationBadgeSummary");
    expect(shared).toContain("AdminGamificationSkillSummary");
    expect(shared).toContain("./admin-credentials");
    expect(shared).toContain("./admin-student-growth");

    expect(srcTypes).toContain("../../shared/admin-gamification");
    expect(srcTypes).toContain("AdminGamificationSummary as GamificationSummary");
    expect(srcTypes).not.toContain("export interface GamificationSummary");
  });

  it("uses a typed admin gamification hook", () => {
    const hook = read("apps/web/src/hooks/admin-school/useGamification.ts");

    expect(hook).toContain("../../../shared/admin-gamification");
    expect(hook).toContain("AdminGamificationSummaryResponse");
    expect(hook).toContain("adminGamificationQueryKeys");
    expect(hook).toContain('apiClient.get<AdminGamificationSummaryResponse>("/gamification")');
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("apiClient.get('/gamification')");
    expect(hook).not.toContain("from '../../types'");
    expect(hook).not.toContain("as AdminGamificationSummary");
    expect(hook).not.toContain("as any");
  });

  it("keeps the gamification route admin-only, validated, and school-scoped", () => {
    const route = read("backend/routes/gamification.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("validate(adminGamificationSummaryReadSchema)");
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("AdminGamificationSummary");
    expect(route).toContain("CountRow");
    expect(route).toContain("WHERE school_id = ?");
    expect(route).toContain('status: "success"');
    expect(route).not.toContain("results:");
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain("as { count: number }");

    expect(validations).toContain("adminGamificationSummaryReadSchema");
    expect(validations).toContain("adminGamificationEmptyQuerySchema");
    expect(validations).toContain("adminGamificationEmptyBodySchema");
  });
});
