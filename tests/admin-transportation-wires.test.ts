import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin transportation wires", () => {
  it("uses shared admin transportation contracts across aliases and hooks", () => {
    const shared = read("shared/admin-transportation.ts");
    const srcTypes = read("src/types/index.ts");
    const hooks = read("src/hooks/admin-school/useAdminOps.ts");

    expect(shared).toContain("AdminTransportationSuccessResponse");
    expect(shared).toContain("AdminTransportationRoute");
    expect(shared).toContain("AdminTransportationAssignment");
    expect(shared).toContain("adminTransportationStatuses");
    expect(shared).toContain("adminTransportationAssignmentStatuses");

    expect(srcTypes).toContain("../../shared/admin-transportation");
    expect(srcTypes).toContain("AdminTransportationRoute as Transportation");
    expect(srcTypes).toContain(
      "AdminTransportationRouteFilters as TransportationFilters",
    );
    expect(srcTypes).toContain(
      "AdminTransportationAssignment as TransportationAssignment",
    );

    expect(hooks).toContain("../../../shared/admin-transportation");
    expect(hooks).toContain("AdminTransportationRouteListResponse");
    expect(hooks).toContain("AdminTransportationAssignmentListResponse");
    expect(hooks).toContain("AdminTransportationRouteDeleteResponse");
    expect(hooks).toContain("AdminTransportationAssignmentDeleteResponse");
    expect(hooks).toContain(
      "TransportationFilters = AdminTransportationRouteFilters",
    );
    expect(hooks).toContain("transportationQueryKey(filters)");
    expect(hooks).toContain("transportationAssignmentsQueryKey(filters)");
    expect(hooks).toContain("student_id: filters?.student_id");
    expect(hooks).toContain("transport_id: filters?.transport_id");
    expect(hooks).not.toContain("data.data as Transportation");
    expect(hooks).not.toContain("data.data as TransportationAssignment");
    expect(hooks).not.toContain("URLSearchParams");
  });

  it("hardens transportation routes as admin-only and strictly validated", () => {
    const route = read("backend/routes/transportation.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("validate(transportationListQuerySchema)");
    expect(route).toContain("validate(transportationIdSchema)");
    expect(route).toContain("validate(transportationLocationSchema)");
    expect(route).toContain("validate(transportationAssignmentQuerySchema)");
    expect(route).toContain("validate(transportationAssignmentIdSchema)");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain("deleteRouteWithAssignments");
    expect(route).toContain('res.json({ status: "success", data');
    expect(route).not.toContain('restrictTo("admin", "staff")');
    expect(route).not.toContain("results:");
    expect(route).not.toContain("Transport assignment deleted");
    expect(route).not.toContain("Transportation route deleted");
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain("data: data ?? null");

    expect(validations).toContain("export const transportationIdSchema");
    expect(validations).toContain(
      "export const transportationAssignmentIdSchema",
    );
    expect(validations).toContain("adminTransportationStatuses");
    expect(validations).toContain("adminTransportationAssignmentStatuses");
    expect(validations).toContain('z.string().uuid("Invalid student ID")');
    expect(validations).toContain(
      "At least one transport assignment field is required",
    );
    expect(validations).toContain("Invalid location timestamp");
  });

  it("keeps the AdminOps transportation page wired to real data and errors", () => {
    const page = read(
      "src/pages/admin-school/AdminOps/Transportation/index.tsx",
    );
    const modal = read(
      "src/pages/admin-school/AdminOps/Transportation/AddRouteModal.tsx",
    );

    expect(page).toContain("TransportationFilters");
    expect(page).toContain("activeRouteFilters");
    expect(page).toContain("useTransportation()");
    expect(page).toContain("useTransportation(activeRouteFilters)");
    expect(page).toContain("useTransportationAssignments()");
    expect(page).toContain("useStudents()");
    expect(page).toContain("allRoutes?.filter");
    expect(page).toContain("refetchRouteData");
    expect(page).toContain("assignableStudents.map");
    expect(page).toContain("readErrorMessage(error, fallback)");
    expect(page).toContain("r.capacity ?? 0");
    expect(page).toContain("setRouteFormTarget(route)");
    expect(page).toContain("setAssignmentDeleteTarget(assignment)");
    expect(page).not.toContain("catch {");
    expect(page).not.toContain("localStorage");
    expect(page).not.toContain("matchTab");

    expect(modal).toContain("useCreateTransportation");
    expect(modal).toContain("useUpdateTransportation");
    expect(modal).toContain("type Transportation as TransportationRoute");
    expect(modal).toContain("route?: TransportationRoute | null");
    expect(modal).toContain("nameRef.current?.focus()");
    expect(modal).toContain('id={formId}');
    expect(modal).toContain("type=\"submit\"");
    expect(modal).toContain("form={formId}");
    expect(modal).toContain("updateTransportation.mutateAsync");
    expect(modal).not.toContain("setTimeout");
    expect(modal).not.toContain("../../../../types");
    expect(modal).not.toContain("onClick={handleSubmit}");
  });
});
