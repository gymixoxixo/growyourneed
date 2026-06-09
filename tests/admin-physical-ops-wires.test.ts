import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin physical operations wires", () => {
  it("uses shared physical-ops contracts in hooks, aliases, and pages", () => {
    const shared = read("shared/admin-physical-ops.ts");
    const srcTypes = read("apps/web/src/types/index.ts");
    const hooks = read("apps/web/src/hooks/admin-school/useAdminOps.ts");
    const inventoryPage = read("apps/web/src/pages/admin-school/AdminOps/Inventory/index.tsx");
    const facilitiesPage = read("apps/web/src/pages/admin-school/AdminOps/Facilities/index.tsx");

    expect(shared).toContain("AdminPhysicalOpsSuccessResponse");
    expect(shared).toContain("AdminInventoryItem");
    expect(shared).toContain("AdminBuilding");
    expect(shared).toContain("AdminFacility");
    expect(shared).toContain("adminInventoryStatuses");
    expect(shared).toContain("adminBuildingStatuses");
    expect(shared).toContain("adminFacilityStatuses");

    expect(srcTypes).toContain("../../shared/admin-physical-ops");
    expect(hooks).toContain("../../../shared/admin-physical-ops");
    expect(hooks).toContain("AdminInventoryListResponse");
    expect(hooks).toContain("AdminBuildingListResponse");
    expect(hooks).toContain("AdminFacilityListResponse");
    expect(hooks).toContain("AdminInventoryDeleteResponse");
    expect(hooks).toContain("textParam(filters?.search)");
    expect(hooks).toContain("enumParam(filters?.status)");
    expect(hooks).not.toContain("|| undefined");
    expect(hooks).not.toContain("as InventoryItem");
    expect(hooks).not.toContain("as Building");
    expect(hooks).not.toContain("as Facility");

    expect(inventoryPage).toContain("AdminInventoryItem");
    expect(inventoryPage).toContain("AdminInventoryFilters");
    expect(inventoryPage).toContain("inventoryFilters");
    expect(inventoryPage).toContain("useInventory(inventoryFilters)");
    expect(inventoryPage).not.toContain("const filtered = (items ?? []).filter");
    expect(inventoryPage).toContain("setEditItem");
    expect(inventoryPage).toContain("item={model.modals.editItem}");
    expect(inventoryPage).toContain("<Pencil");
    expect(inventoryPage).toContain("onRetry");
    expect(inventoryPage).not.toContain("catch {");

    expect(facilitiesPage).toContain("AdminFacilityDetailItem");
    expect(facilitiesPage).toContain("setEditBuilding");
    expect(facilitiesPage).toContain("setEditSpace");
    expect(facilitiesPage).toContain("building={model.modals.editBuilding}");
    expect(facilitiesPage).toContain("facility={model.modals.editSpace}");
    expect(facilitiesPage).toContain("<Pencil");
    expect(facilitiesPage).toContain("onRetry");
    expect(facilitiesPage).toContain("formatArea(building.area_sqft, t)");
    expect(facilitiesPage).toContain("area: area.toLocaleString()");
    expect(facilitiesPage).not.toContain("catch {");
  });

  it("keeps create and edit modals wired to real mutations", () => {
    const inventoryModal = read(
      "apps/web/src/pages/admin-school/AdminOps/Inventory/AddInventoryItemModal.tsx",
    );
    const buildingModal = read(
      "apps/web/src/pages/admin-school/AdminOps/Facilities/AddBuildingModal.tsx",
    );
    const spaceModal = read(
      "apps/web/src/pages/admin-school/AdminOps/Facilities/AddSpaceModal.tsx",
    );

    expect(inventoryModal).toContain("useCreateInventory");
    expect(inventoryModal).toContain("useUpdateInventory");
    expect(inventoryModal).toContain("item?: AdminInventoryItem | null");
    expect(inventoryModal).toContain("updateInventory.mutate");
    expect(inventoryModal).not.toContain("as AdminInventoryCreatePayload");

    expect(buildingModal).toContain("useCreateBuilding");
    expect(buildingModal).toContain("useUpdateBuilding");
    expect(buildingModal).toContain("building?: AdminBuilding | null");
    expect(buildingModal).toContain("updateBuilding.mutate");
    expect(buildingModal).not.toContain("as AdminBuildingCreatePayload");

    expect(spaceModal).toContain("useCreateFacility");
    expect(spaceModal).toContain("useUpdateFacility");
    expect(spaceModal).toContain("facility?: AdminFacility | null");
    expect(spaceModal).toContain("adminFacilityStatuses");
    expect(spaceModal).toContain("updateFacility.mutateAsync");
  });

  it("hardens physical-ops routes as admin-only and strictly validated", () => {
    const inventoryRoute = read("backend/routes/inventory.ts");
    const buildingsRoute = read("backend/routes/buildings.ts");
    const facilitiesRoute = read("backend/routes/facilities.ts");
    const validations = read("backend/validations/index.ts");

    for (const route of [inventoryRoute, buildingsRoute, facilitiesRoute]) {
      expect(route).toContain('router.use(restrictTo("admin"))');
      expect(route).toContain("School-scoped admin access required");
      expect(route).toContain("WHERE id = ? AND school_id = ?");
      expect(route).toContain('res.json({ status: "success", data');
      expect(route).not.toContain(["results", ":"].join(""));
      expect(route).not.toContain(["SELECT", "*"].join(" "));
    }

    expect(inventoryRoute).toContain("validate(inventoryListSchema)");
    expect(inventoryRoute).toContain("validate(inventoryIdSchema)");
    expect(inventoryRoute).toContain("validate(inventoryCreateSchema)");
    expect(inventoryRoute).toContain("validate(inventoryUpdateSchema)");
    expect(inventoryRoute).toContain("deriveInventoryStatus");

    expect(buildingsRoute).toContain("validate(buildingListSchema)");
    expect(buildingsRoute).toContain("validate(buildingIdSchema)");
    expect(buildingsRoute).toContain("validate(buildingCreateSchema)");
    expect(buildingsRoute).toContain("validate(buildingUpdateSchema)");

    expect(facilitiesRoute).toContain("validate(facilityListSchema)");
    expect(facilitiesRoute).toContain("validate(facilityIdSchema)");
    expect(facilitiesRoute).toContain("validate(facilityCreateSchema)");
    expect(facilitiesRoute).toContain("validate(facilityUpdateSchema)");

    expect(validations).toContain("export const inventoryListSchema");
    expect(validations).toContain("export const inventoryUpdateSchema");
    expect(validations).toContain("export const buildingListSchema");
    expect(validations).toContain("export const buildingUpdateSchema");
    expect(validations).toContain("export const facilityListSchema");
    expect(validations).toContain("export const facilityUpdateSchema");
    expect(validations).toContain("adminInventoryStatuses");
    expect(validations).toContain("adminBuildingStatuses");
    expect(validations).toContain("adminFacilityStatuses");
  });
});
