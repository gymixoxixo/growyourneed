import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin documents wires", () => {
  it("uses shared document contracts and typed hook envelopes", () => {
    const shared = read("shared/documents.ts");
    const hook = read("apps/web/src/hooks/admin-school/useDocuments.ts");
    const types = read("apps/web/src/types/index.ts");

    expect(shared).toContain("DocumentRecord");
    expect(shared).toContain("documentStatuses");
    expect(shared).toContain('["active", "archived"]');
    expect(shared).toContain("DocumentListResponse");
    expect(shared).toContain("DocumentDeleteResponse");
    expect(shared).not.toContain("pending");
    expect(shared).not.toContain("verified");
    expect(shared).not.toContain("rejected");

    expect(types).toContain("../../shared/documents");
    expect(types).toContain("DocumentRecord as Document");
    expect(types).toContain("DocumentCreatePayload as CreateDocumentPayload");
    expect(types).toContain("DocumentUpdatePayload as UpdateDocumentPayload");

    expect(hook).toContain("../../../shared/documents");
    expect(hook).toContain("DocumentListResponse");
    expect(hook).toContain("DocumentDeleteResponse");
    expect(hook).toContain("documentFiltersKey");
    expect(hook).toContain("return data.data");
    expect(hook).toContain("return data.data.id");
    expect(hook).not.toContain("data.data as");
    expect(hook).not.toContain("as Document");
  });

  it("hardens document routes with scoped roles, strict validation, and exact envelopes", () => {
    const route = read("backend/routes/documents.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin", "teacher", "individual"))');
    expect(route).toContain("requireDocumentOwnership");
    expect(route).toContain("requireDocumentScope");
    expect(route).toContain("Document scope not found");
    expect(route).toContain("status = ?");
    expect(route).toContain("validate(documentListQuerySchema)");
    expect(route).toContain("validate(documentSchema)");
    expect(route).toContain("validate(documentUpdateSchema)");
    expect(route).toContain("validate(documentParamsSchema)");
    expect(route).toContain("normalizeDocumentFileUrl");
    expect(route).toContain("toSafeDocumentRecord");
    expect(route).toContain("data: { id: req.params.id }");
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain("results:");
    expect(route).not.toContain('message: "Document deleted"');

    expect(validations).toContain("export const documentListQuerySchema");
    expect(validations).toContain("export const documentSchema");
    expect(validations).toContain("export const documentUpdateSchema");
    expect(validations).toContain("documentStatuses");
    expect(validations).toContain("getSafeInternalOrHttpUrl");
    expect(validations).toContain("At least one document field is required");
    expect(validations).toContain(".strict()");
  });

  it("wires the admissions documents page to real edit/status/file-url behavior", () => {
    const page = read("apps/web/src/pages/admin-school/Admissions/Documents/index.tsx");

    expect(page).toContain("useUpdateDocument");
    expect(page).toContain("DocumentStatus");
    expect(page).toContain("DocumentListFilters");
    expect(page).toContain("documentStatuses");
    expect(page).toContain("useDocuments(documentFilters)");
    expect(page).toContain("data: allDocuments");
    expect(page).toContain("data: visibleDocuments");
    expect(page).toContain("buildUpdatePayload");
    expect(page).toContain("getErrorMessage");
    expect(page).toContain("toDocumentStatus");
    expect(page).toContain("refetchStats");
    expect(page).toContain("refetchList");
    expect(page).toContain("documents.load_failed");
    expect(page).toContain("openEdit");
    expect(page).toContain("Edit Document");
    expect(page).toContain("File URL");
    expect(page).toContain("Active");
    expect(page).toContain("Archived");
    expect(page).not.toContain("event.target.value as DocumentStatus");
    expect(page).not.toContain("<ErrorState />");
    expect(page).not.toContain("catch {");
    expect(page).not.toContain("pending review");
    expect(page).not.toContain("Verified");
    expect(page).not.toContain("Rejected");
    expect(page).not.toContain("Ã¢");
  });
});
