import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin assets wires", () => {
  it("uses shared asset contracts and typed hook envelopes", () => {
    const shared = read("shared/admin-assets.ts");
    const hook = read("apps/web/src/hooks/admin-school/useAssets.ts");
    const page = read("apps/web/src/pages/admin-school/Assets/AssetList.tsx");

    expect(shared).toContain("AdminAsset");
    expect(shared).toContain("adminAssetCategories");
    expect(shared).toContain("adminAssetStatuses");
    expect(shared).toContain("AdminAssetStats");

    expect(hook).toContain("../../../shared/admin-assets");
    expect(hook).toContain("AdminAssetListResponse");
    expect(hook).toContain("AdminAssetStatsResponse");
    expect(hook).toContain("AdminAssetDeleteResponse");
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("as Asset[]");
    expect(hook).not.toContain("total_assets");
    expect(hook).not.toContain("assigned_assets");

    expect(page).toContain("useUsers");
    expect(page).toContain("adminAssetCategories");
    expect(page).toContain("adminAssetConditions");
    expect(page).toContain("adminAssetStatuses");
    expect(page).toContain("setAssignToUserId");
    expect(page).toContain("assignableUsers.map");
    expect(page).not.toContain("Assign To (User ID)");
    expect(page).not.toContain("assigned_to_name: e.target.value");
    expect(page).not.toContain("stats?.total_assets");
    expect(page).not.toContain("stats?.assigned_assets");
    expect(page).not.toMatch(/[\u00c3\u00a2\ufffd]/);
  });

  it("hardens asset routes with admin-only protection and strict validation", () => {
    const route = read("backend/routes/assets.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("ensureSameSchoolUser");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain("validate(assetListSchema)");
    expect(route).toContain("validate(assetStatsSchema)");
    expect(route).toContain("validate(assetIdSchema)");
    expect(route).toContain("validate(assetUpdateSchema)");
    expect(route).not.toContain(["SELECT", "*"].join(" "));
    expect(route).not.toContain("data: null");
    expect(route).not.toContain("return res.status(404)");

    expect(validations).toContain("export const assetListSchema");
    expect(validations).toContain("export const assetIdSchema");
    expect(validations).toContain("export const assetStatsSchema");
    expect(validations).toContain("export const assetUpdateSchema");
    expect(validations).toContain("adminAssetCategories");
    expect(validations).toContain("adminAssetStatuses");
    expect(validations).toContain("At least one asset field is required");
  });
});
