import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin budget wires", () => {
  it("uses shared budget contracts across types, hooks, and UI", () => {
    const shared = read("shared/admin-budget.ts");
    const srcTypes = read("apps/web/src/types/index.ts");
    const hooks = read("apps/web/src/hooks/admin-school/useFinance.ts");
    const page = read("apps/web/src/pages/admin-school/Finance/Budget/index.tsx");
    const modal = read(
      "apps/web/src/pages/admin-school/Finance/Budget/CreateBudgetRequestModal.tsx",
    );

    expect(shared).toContain("AdminBudgetSuccessResponse");
    expect(shared).toContain("AdminBudgetRecord");
    expect(shared).toContain("AdminBudgetFilters");
    expect(shared).toContain("AdminBudgetCreatePayload");
    expect(shared).toContain("AdminBudgetUpdatePayload");
    expect(shared).toContain("adminBudgetStatuses");
    expect(shared).toContain('"active", "closed", "frozen"');
    expect(shared).not.toContain("pending");

    expect(srcTypes).toContain("../../shared/admin-budget");
    expect(hooks).toContain("../../../shared/admin-budget");
    expect(hooks).toContain("AdminBudgetListResponse");
    expect(hooks).toContain("AdminBudgetDeleteResponse");
    expect(hooks).toContain("budgetQueryKey");
    expect(hooks).not.toContain("data.data as");

    expect(page).toContain("AdminBudgetRecord");
    expect(page).toContain("setEditTarget(budget)");
    expect(page).toContain("budget={editTarget}");
    expect(page).toContain("<Edit2");
    expect(page).toContain("isDeleting={deleteBudget.isPending}");
    expect(page).toContain("loading={isDeleting}");

    expect(modal).toContain("useCreateBudget");
    expect(modal).toContain("useUpdateBudget");
    expect(modal).toContain("budget?: AdminBudgetRecord | null");
    expect(modal).toContain("updateBudget.mutate");
    expect(modal).not.toContain("reason");
    expect(modal).not.toContain("pending");
    expect(modal).not.toContain("setTimeout");
    expect(modal).not.toContain("Engineering");
    expect(modal).not.toContain("New Budget Request");
  });

  it("hardens budget routes as admin-only, school-scoped, and strictly validated", () => {
    const route = read("backend/routes/budget.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("validate(budgetListSchema)");
    expect(route).toContain("validate(budgetIdSchema)");
    expect(route).toContain("validate(budgetCreateSchema)");
    expect(route).toContain("validate(budgetUpdateSchema)");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain('res.json({ status: "success", data');
    expect(route).toContain("spent ?? 0");
    expect(route).not.toContain("results:");
    expect(route).not.toContain("spent ||");
    expect(route).not.toContain("status ||");
    expect(route).not.toContain("Budget item deleted");
    expect(route).not.toContain("SELECT *");

    expect(validations).toContain("export const budgetListSchema");
    expect(validations).toContain("export const budgetIdSchema");
    expect(validations).toContain("export const budgetCreateSchema");
    expect(validations).toContain("export const budgetUpdateSchema");
    expect(validations).toContain("At least one budget field is required");
    expect(validations).toContain("adminBudgetStatuses");
  });
});
