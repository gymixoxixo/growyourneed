import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin academic-year wires", () => {
  it("uses shared academic-year contracts and typed hook envelopes", () => {
    const shared = read("shared/admin-academic-years.ts");
    const hook = read("apps/web/src/hooks/admin-school/useAcademicYears.ts");

    expect(shared).toContain("AdminAcademicYear");
    expect(shared).toContain("AdminAcademicYearRolloverLog");
    expect(shared).toContain("adminAcademicYearStatuses");
    expect(shared).toContain("adminAcademicYearRolloverActions");
    expect(shared).toContain("adminAcademicYearRolloverStatuses");
    expect(shared).toContain('"planning"');
    expect(shared).toContain('"active"');
    expect(shared).toContain('"archived"');
    expect(shared).toContain('"promote"');
    expect(shared).toContain('"retain"');

    expect(hook).toContain("../../../shared/admin-academic-years");
    expect(hook).toContain("AdminAcademicYearListResponse");
    expect(hook).toContain("AdminCurrentAcademicYearResponse");
    expect(hook).toContain("AdminAcademicYearDeleteResponse");
    expect(hook).toContain("AdminAcademicYearRolloverResponse");
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("interface AcademicYear");
    expect(hook).not.toContain("status: string");
    expect(hook).not.toContain("data.data as");
  });

  it("wires pages to shared statuses, rollover action, and truthful states", () => {
    const years = read("apps/web/src/pages/admin-school/AcademicYears/Years.tsx");
    const rollover = read("apps/web/src/pages/admin-school/AcademicYears/Rollover.tsx");

    expect(years).toContain("adminAcademicYearStatuses");
    expect(years).toContain("AdminAcademicYearStatus");
    expect(years).toContain("statusLabel(year.status)");
    expect(years).toContain("ErrorState onRetry");
    expect(years).toContain("disabled={Boolean(year.is_current)}");
    expect(years).toContain("isDeleting: remove.isPending");
    expect(years).toContain("loading={model.actions.isDeleting}");
    expect(years).not.toContain("Ã¢â‚¬â€œ");
    expect(years).not.toContain('z.enum(["planning"');

    expect(rollover).toContain("adminAcademicYearRolloverActions");
    expect(rollover).toContain("AdminAcademicYearRolloverAction");
    expect(rollover).toContain("isRolloverAction");
    expect(rollover).toContain("actionLabel(log.action)");
    expect(rollover).toContain("statusLabel(log.status)");
    expect(rollover).toContain("logsError");
    expect(rollover).not.toContain("as AdminAcademicYearRolloverAction");
  });

  it("hardens academic-year routes with admin-only protection and strict validation", () => {
    const route = read("backend/routes/academic-years.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("validate(academicYearListSchema)");
    expect(route).toContain("validate(academicYearCurrentSchema)");
    expect(route).toContain("validate(academicYearCreateSchema)");
    expect(route).toContain("validate(academicYearUpdateSchema)");
    expect(route).toContain("validate(academicYearIdSchema)");
    expect(route).toContain("validate(academicYearRolloverLogsSchema)");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain("data: { id: req.params.id }");
    expect(route).not.toContain("data: null");
    expect(route).not.toContain("return res.status(404)");

    expect(validations).toContain("export const academicYearListSchema");
    expect(validations).toContain("export const academicYearCurrentSchema");
    expect(validations).toContain("export const academicYearIdSchema");
    expect(validations).toContain("export const academicYearCreateSchema");
    expect(validations).toContain("export const academicYearUpdateSchema");
    expect(validations).toContain("academicYearRolloverLogsSchema");
    expect(validations).toContain("adminAcademicYearStatuses");
    expect(validations).toContain("adminAcademicYearRolloverActions");
    expect(validations).toContain("At least one academic year field is required");
  });
});
