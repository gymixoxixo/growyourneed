import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin approvals wires", () => {
  it("uses shared approval contracts in hooks and page wiring", () => {
    const shared = read("shared/admin-approvals.ts");
    const hook = read("apps/web/src/hooks/admin-school/useApprovals.ts");
    const page = read("apps/web/src/pages/admin-school/Credentials/Approvals/index.tsx");
    const types = read("apps/web/src/types/index.ts");

    expect(shared).toContain("AdminApprovalSuccessResponse");
    expect(shared).toContain("adminApprovalTypes");
    expect(shared).toContain("adminApprovalStatuses");
    expect(shared).toContain("AdminApprovalActionPayload");
    expect(shared).toContain("AdminApplicationApproval");
    expect(shared).toContain("AdminLeaveApproval");

    expect(hook).toContain("../../../shared/admin-approvals");
    expect(hook).toContain("AdminApprovalListResponse");
    expect(hook).toContain("AdminApprovalResponse");
    expect(hook).toContain("approvalFiltersKey");
    expect(hook).toContain("params: approvalRequestParams(filters)");
    expect(hook).toContain("`/approvals/${type}/${id}`");
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("apiClient.post('/approvals'");
    expect(hook).not.toContain("entity_type");
    expect(hook).not.toContain("ApiError");

    expect(page).toContain("useApprovals(filters)");
    expect(page).toContain("useApprovals()");
    expect(page).toContain("type Approval");
    expect(page).toContain("approval.entity_id");
    expect(page).toContain("approval.type");
    expect(page).not.toContain("../../../../types");
    expect(page).not.toContain("requested_by?.slice");
    expect(page).not.toContain("Ã¢â‚¬â€");

    expect(types).toContain("export type { AdminApproval as Approval } from");
  });

  it("hardens approval routes and validation for admin school scope", () => {
    const route = read("backend/routes/approvals.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped access required");
    expect(route).toContain("validate(approvalListSchema)");
    expect(route).toContain("validate(approvalActionSchema)");
    expect(route).toContain("getLeaveApproval");
    expect(route).toContain("getApplicationApproval");
    expect(route).toContain("WHERE l.id = ? AND l.school_id = ?");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain("approved_by = ?");
    expect(route).not.toContain("results:");
    expect(route).not.toContain("let table");
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain("`${table}`");

    expect(validations).toContain("export const approvalListSchema");
    expect(validations).toContain("export const approvalActionSchema");
    expect(validations).toContain("adminApprovalTypes");
    expect(validations).toContain("adminApprovalStatuses");
    expect(validations).toContain("adminApprovalDecisions");
  });
});
