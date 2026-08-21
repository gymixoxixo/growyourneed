import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(ROOT, relativePath), "utf8");
}

describe("admin HR directory wires", () => {
  it("defines typed shared contracts for teacher and staff directory members", assertSharedTypes);
  it(
    "keeps staff-only payroll directory behavior and adds a dedicated HR directory hook",
    assertHookWire,
  );
  it("renders HR directory from typed teacher/staff data with truthful states", assertPageWire);
  it("keeps the backend user directory admin-only with strict role validation", assertBackendWire);
});

function assertSharedTypes() {
  const shared = read("shared/admin-users.ts");

  expect(shared).toContain('adminHrStaffDirectoryRoles = ["teacher", "staff"] as const');
  expect(shared).toContain("AdminHrStaffDirectoryRole");
  expect(shared).toContain("AdminHrStaffDirectoryMember");
  expect(shared).toContain("AdminStaffDirectoryMember");
  expect(shared).toContain("AdminHrStaffDirectorySummary");
  expect(shared).toContain("isAdminHrStaffDirectoryRole");
}

function assertHookWire() {
  const hook = read("apps/web/src/hooks/admin-school/useStaff.ts");

  expect(hook).toContain("../../../shared/admin-users");
  expect(hook).toContain("adminHrStaffDirectoryRoles");
  expect(hook).toContain("AdminHrStaffDirectoryMember");
  expect(hook).toContain("AdminStaffDirectoryMember");
  expect(hook).toContain("useHrStaffDirectory");
  expect(hook).toContain('"hr-staff-directory"');
  expect(hook).toContain("Promise.all");
  expect(hook).toContain('fetchDirectoryUsersByRole("staff")');
  expect(hook).toContain("return data.data");
  expect(hook).not.toContain('from "../../types"');
  expect(hook).not.toContain("type { User }");
  expect(hook).not.toContain('role: "admin"');
}

function assertPageWire() {
  const page = read("apps/web/src/pages/admin-school/HRStaff/Directory/index.tsx");

  expect(page).toContain("useHrStaffDirectory");
  expect(page).toContain("AdminHrStaffDirectoryMember");
  expect(page).toContain("AdminHrStaffDirectorySummary");
  expect(page).toContain("summarizeDirectory");
  expect(page).toContain("filteredDirectory.length === 0");
  expect(page).toContain("retryDirectory");
  expect(page).toContain('"hr.search_directory"');
  expect(page).toContain("t(`hr.role.${person.role}`, person.role)");
  expect(page).not.toContain("void refetch");
  expect(page).not.toContain("useStaffDirectory");
  expect(page).not.toContain("type { User }");
  expect(page).not.toContain("Shield");
  expect(page).not.toContain("Admins");
  expect(page).not.toContain("stats.admins");
}

function assertBackendWire() {
  const route = read("backend/routes/users.ts");
  const validations = read("backend/validations/index.ts");

  expect(route).toContain('router.use(restrictTo("admin"))');
  expect(route).toContain("School-scoped admin access required");
  expect(route).toContain("validate(userListQuerySchema)");
  expect(route).toContain("WHERE school_id = ? AND role = ?");
  expect(route).toContain("role IN (${SCHOOL_MANAGED_ROLE_LIST})");
  expect(route).not.toContain("SELECT *");
  expect(validations).toContain("userListQuerySchema");
  expect(validations).toContain("adminSchoolDirectoryRoles");
  expect(validations).toContain(".strict()");
  expect(validations).not.toContain('z.enum(["admin", "teacher", "parent", "student", "staff"])');
}
