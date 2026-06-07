import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin fee structure wires", () => {
  it("uses shared fee-structure contracts and typed hook envelopes", () => {
    const shared = read("shared/admin-fee-structures.ts");
    const hook = read("src/hooks/admin-school/useFeeStructures.ts");

    expect(shared).toContain("AdminFeeStructure");
    expect(shared).toContain("AdminFeeStructureFilters");
    expect(shared).toContain("AdminFeeStructureCreatePayload");
    expect(shared).toContain("AdminFeeStructureUpdatePayload");
    expect(shared).toContain("adminFeeStructureFrequencies");
    expect(shared).toContain("adminFeeStructureCategories");
    expect(shared).toContain("adminFeeStructureStatuses");
    expect(shared).toContain('"monthly"');
    expect(shared).toContain('"semester"');
    expect(shared).toContain('"tuition"');
    expect(shared).toContain('"active"');

    expect(hook).toContain("../../../shared/admin-fee-structures");
    expect(hook).toContain("AdminFeeStructureListResponse");
    expect(hook).toContain("AdminFeeStructureResponse");
    expect(hook).toContain("AdminFeeStructureDeleteResponse");
    expect(hook).toContain("AdminFeeStructureFilters");
    expect(hook).toContain("return data.data");
    expect(hook).toContain("{ params: filters }");
    expect(hook).not.toContain("interface FeeStructure");
    expect(hook).not.toContain("status: string");
    expect(hook).not.toContain("data.data as");
  });

  it("wires the fee-structure page to real filters, edit, delete, and truthful states", () => {
    const page = read("src/pages/admin-school/Finance/FeeStructures/index.tsx");

    expect(page).toContain("../../../../../shared/admin-fee-structures");
    expect(page).toContain("adminFeeStructureCategories");
    expect(page).toContain("adminFeeStructureFrequencies");
    expect(page).toContain("adminFeeStructureStatuses");
    expect(page).toContain("useFeeStructures(feeFilters)");
    expect(page).toContain("const { data: allFees } = useFeeStructures()");
    expect(page).toContain("useUpdateFeeStructure");
    expect(page).toContain("useDeleteFeeStructure");
    expect(page).toContain("openEdit(fee)");
    expect(page).toContain("updateFee.mutateAsync");
    expect(page).toContain("loading={deleteFee.isPending}");
    expect(page).toContain("ErrorState onRetry");
    expect(page).toContain("statusLabel(fee.status)");
    expect(page).toContain("categoryLabel(fee.category)");
    expect(page).toContain("frequencyLabel(fee.frequency)");
    expect(page).not.toContain("â€“");
    expect(page).not.toContain("interface FeeStructure");
    expect(page).not.toContain('z.enum(["tuition"');
  });

  it("hardens fee-structure routes with admin-only protection and strict validation", () => {
    const route = read("backend/routes/fee-structures.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("validate(feeStructureListSchema)");
    expect(route).toContain("validate(feeStructureIdSchema)");
    expect(route).toContain("validate(feeStructureCreateSchema)");
    expect(route).toContain("validate(feeStructureUpdateSchema)");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain("DELETE FROM fee_structures WHERE id = ? AND school_id = ?");
    expect(route).toContain("data: { id: req.params.id }");
    expect(route).not.toContain("results");
    expect(route).not.toContain('message: "Fee structure deleted"');
    expect(route).not.toContain("2024-2025");

    expect(validations).toContain("export const feeStructureListSchema");
    expect(validations).toContain("export const feeStructureIdSchema");
    expect(validations).toContain("export const feeStructureCreateSchema");
    expect(validations).toContain("export const feeStructureUpdateSchema");
    expect(validations).toContain("adminFeeStructureFrequencies");
    expect(validations).toContain("adminFeeStructureCategories");
    expect(validations).toContain("adminFeeStructureStatuses");
    expect(validations).toContain("At least one fee structure field is required");
  });
});
