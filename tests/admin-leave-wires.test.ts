import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin leave wires", () => {
  it("uses shared leave contracts in hooks and removes stale page statuses", assertLeaveContracts);
  it(
    "hardens leave routes and validations without breaking owner-scoped self-service",
    assertBackendContracts,
  );
});

function assertLeaveContracts() {
  const shared = read("shared/admin-leave.ts");
  const hook = read("apps/web/src/hooks/admin-school/useStaff.ts");
  const page = read("apps/web/src/pages/admin-school/HRStaff/Leave/index.tsx");
  const types = read("apps/web/src/types/index.ts");

  assertSharedContracts(shared);
  assertHookContracts(hook);
  assertTypeExports(types);
  assertPageContracts(page);
}

function assertSharedContracts(shared: string) {
  expect(shared).toContain("AdminLeaveSuccessResponse");
  expect(shared).toContain("adminLeaveTypes");
  expect(shared).toContain("adminLeaveStatuses");
  expect(shared).toContain("AdminLeaveRequest");
  expect(shared).toContain("AdminLeaveFilters");
  expect(shared).toContain("AdminLeaveDeleteResponse");
}

function assertHookContracts(hook: string) {
  expect(hook).toContain("../../../shared/admin-leave");
  expect(hook).toContain("AdminLeaveListResponse");
  expect(hook).toContain("AdminLeaveResponse");
  expect(hook).toContain("AdminLeaveDeleteResponse");
  expect(hook).toContain("leaveFiltersKey");
  expect(hook).toContain("params: leaveRequestParams(filters)");
  expect(hook).toContain("return data.data");
  expect(hook).not.toContain("data.data as LeaveRequest");
  expect(hook).not.toContain("as AdminLeave");
}

function assertTypeExports(types: string) {
  expect(types).toContain("AdminLeaveRequest as LeaveRequest");
  expect(types).toContain("AdminLeaveStatus as LeaveStatus");
}

function assertPageContracts(page: string) {
  expect(page).toContain("adminLeaveStatuses");
  expect(page).toContain("adminLeaveTypes");
  expect(page).toContain("useLeaveRequests(leaveFilters)");
  expect(page).toContain("refetchAllRequests");
  expect(page).toContain("allRequestsError");
  expect(page).toContain("allRequestsLoading");
  expect(page).toContain("formEnd < formStart");
  expect(page).toContain("useUpdateLeave");
  expect(page).toContain("setEditTarget(req)");
  expect(page).toContain("editTarget");
  expect(page).toContain("req.user_name");
  expect(page).toContain("isAdminLeaveType");
  expect(page).not.toContain("cancelled");
  expect(page).not.toContain("as AdminLeaveType");
  expect(page).not.toContain("const filtered = (requests ?? []).filter");
  expect(page).not.toContain("setTimeout");
}

function assertBackendContracts() {
  const route = read("backend/routes/leave.ts");
  const validations = read("backend/validations/index.ts");

  expect(route).toContain("School-scoped access required");
  expect(route).toContain('req.user.role !== "admin"');
  expect(route).toContain('restrictTo("admin")');
  expect(route).toContain("validate(leaveListSchema)");
  expect(route).toContain("validate(leaveIdSchema)");
  expect(route).toContain("validate(leaveSchema)");
  expect(route).toContain("validate(leaveUpdateSchema)");
  expect(route).toContain("validate(leaveStatusUpdateSchema)");
  expect(route).toContain("logAsyncFailure");
  expect(route).toContain("Leave decision SMS delivery failed");
  expect(route).toContain("WHERE l.id = ? AND l.school_id = ?");
  expect(route).toContain("DELETE FROM leave_requests WHERE id = ? AND school_id = ?");
  expect(route).toContain("data: { id: req.params.id }");
  expect(route).not.toContain("results:");
  expect(route).not.toContain('message: "Leave request deleted"');
  expect(route).not.toContain("SELECT *");
  expect(route).not.toContain("statusUpdateSchema");
  expect(route).not.toContain("catch(() => undefined)");
  assertValidationContracts(validations);
}

function assertValidationContracts(validations: string) {
  expect(validations).toContain("export const leaveListSchema");
  expect(validations).toContain("export const leaveIdSchema");
  expect(validations).toContain("export const leaveUpdateSchema");
  expect(validations).toContain("export const leaveStatusUpdateSchema");
  expect(validations).toContain("adminLeaveStatuses");
  expect(validations).toContain("adminLeaveTypes");
  expect(validations).toContain("adminLeaveDecisionStatuses");
  expect(validations).toContain("Invalid leave date");
  expect(validations).toContain("End date must be on or after start date");
}
