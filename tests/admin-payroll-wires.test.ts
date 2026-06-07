import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin payroll wires", () => {
  it("uses shared payroll contracts in hooks, page, modal, and legacy type exports", () => {
    const shared = read("shared/admin-payroll.ts");
    const hook = read("src/hooks/admin-school/useHR.ts");
    const page = read("src/pages/admin-school/Finance/Payroll/index.tsx");
    const modal = read(
      "src/pages/admin-school/Finance/Payroll/AddEmployeeModal.tsx",
    );
    const types = read("src/types/index.ts");

    expect(shared).toContain("AdminPayrollSuccessResponse");
    expect(shared).toContain("adminPayrollStatuses");
    expect(shared).toContain("AdminPayrollRecord");
    expect(shared).toContain("AdminPayrollFilters");
    expect(shared).toContain("Partial<AdminPayrollCreatePayload>");
    expect(shared).toContain("AdminPayrollDeleteResponse");

    expect(hook).toContain("../../../shared/admin-payroll");
    expect(hook).toContain("AdminPayrollListResponse");
    expect(hook).toContain("AdminPayrollResponse");
    expect(hook).toContain("AdminPayrollDeleteResponse");
    expect(hook).toContain("payrollFiltersKey");
    expect(hook).toContain("params: payrollRequestParams(filters)");
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("data.data as Payroll");
    expect(hook).not.toContain("as AdminPayroll");

    expect(types).toContain("AdminPayrollRecord as Payroll");
    expect(types).toContain("AdminPayrollStatus as PayrollStatus");
    expect(types).not.toContain("employee_name?: string");

    expect(page).toContain("usePayroll(payrollFilters)");
    expect(page).toContain("adminPayrollStatuses");
    expect(page).toContain("setEditTarget");
    expect(page).toContain("record={editTarget}");
    expect(page).toContain("employee_name");
    expect(page).toContain("benefits_payroll_note");
    expect(page).not.toContain("Health Insurance");
    expect(page).not.toContain("Retirement Plan");
    expect(page).not.toContain("Paid Time Off");

    expect(modal).toContain("useStaffDirectory");
    expect(modal).toContain("useCreatePayroll");
    expect(modal).toContain("useUpdatePayroll");
    expect(modal).toContain("firstInputRef.current?.focus()");
    expect(modal).toContain("user_id: userId");
    expect(modal).toContain("adminPayrollStatuses");
    expect(modal).not.toContain("setTimeout");
    expect(modal).not.toContain("const [role");
    expect(modal).not.toContain("const [department");
    expect(modal).not.toContain("employee_name:");
  });

  it("hardens payroll routes and strict validations for admin school scope", () => {
    const route = read("backend/routes/payroll.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped access required");
    expect(route).toContain("validate(payrollListSchema)");
    expect(route).toContain("validate(payrollIdSchema)");
    expect(route).toContain("validate(payrollSchema)");
    expect(route).toContain("validate(payrollUpdateSchema)");
    expect(route).toContain("parsePayrollUpdateBody");
    expect(route).toContain("body.user_id ?? existing.user_id");
    expect(route).toContain("body.amount ?? existing.amount");
    expect(route).toContain("nextOptionalDate(body.pay_date, existing.pay_date)");
    expect(route).toContain("Payroll user not found for this school");
    expect(route).toContain("u.school_id = p.school_id");
    expect(route).toContain("WHERE p.id = ? AND p.school_id = ?");
    expect(route).toContain("data: { id: req.params.id }");
    expect(route).toContain("body.deductions ?? 0");
    expect(route).not.toContain("JOIN_COLS.replace");
    expect(route).not.toContain("deductions || 0");
    expect(route).not.toContain("results:");
    expect(route).not.toContain('message: "Payroll record deleted"');
    expect(route).not.toContain("SELECT *");

    expect(validations).toContain("export const payrollListSchema");
    expect(validations).toContain("export const payrollIdSchema");
    expect(validations).toContain("export const payrollUpdateSchema");
    expect(validations).toContain("payrollBodySchema.partial().strict()");
    expect(validations).toContain("At least one payroll field is required");
    expect(validations).toContain("Invalid payroll date");
    expect(validations).toContain("adminPayrollStatuses");
    expect(validations).toContain(".strict()");
    expect(validations).toContain("adminPayrollSearchMaxLength");
  });
});
