import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin collaboration wires", () => {
  it("uses shared collaboration contracts in hooks and edit-capable page wiring", () => {
    const shared = read("shared/admin-collaboration.ts");
    const hook = read("apps/web/src/hooks/admin-school/useCollaboration.ts");
    const page = read("apps/web/src/pages/admin-school/SchoolLife/Collaboration.tsx");

    expect(shared).toContain("AdminCollaborationSuccessResponse");
    expect(shared).toContain("AdminCollaborationRoom");
    expect(shared).toContain("adminCollaborationStatuses");
    expect(shared).toContain("participant_count");
    expect(shared).toContain("parseAdminCollaborationParticipantIds");
    expect(shared).toContain("AdminCollaborationDeleteResponse");

    expect(hook).toContain("../../../shared/admin-collaboration");
    expect(hook).toContain("AdminCollaborationListResponse");
    expect(hook).toContain("AdminCollaborationResponse");
    expect(hook).toContain("AdminCollaborationDeleteResponse");
    expect(hook).toContain("useQuery<AdminCollaborationRoom[], Error>");
    expect(hook).toContain("useMutation<");
    expect(hook).toContain("status: filters?.status");
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("URLSearchParams");
    expect(hook).not.toContain("as CollaborationRoom");
    expect(hook).not.toContain("../../types");

    expect(page).toContain("useUsers");
    expect(page).toContain("isAxiosError");
    expect(page).toContain("getApiErrorMessage");
    expect(page).toContain("adminCollaborationStatuses");
    expect(page).toContain("statusFilter");
    expect(page).toContain("setStatusFilter");
    expect(page).toContain("isCollaborationStatus");
    expect(page).toContain("status: statusFilter");
    expect(page).toContain("statusClasses");
    expect(page).toContain("participant_ids");
    expect(page).toContain("parseAdminCollaborationParticipantIds");
    expect(page).toContain("userDisplayName");
    expect(page).toContain("participantIdsForRoom");
    expect(page).toContain("event.target.selectedOptions");
    expect(page).toContain("useUpdateCollaborationRoom");
    expect(page).toContain("openEditForm");
    expect(page).toContain("editingRoom");
    expect(page).toContain("participant_count");
    expect(page).toContain("deleteRoom.isPending");
    expect(page).toContain("disabled={isSaving}");
    expect(page).not.toContain("JSON.parse");
    expect(page).not.toContain("err instanceof Error");
    expect(page).not.toContain("Ã¢Ë†Å¾");
    expect(page).not.toContain('toast.error("Failed")');
  });

  it("hardens collaboration routes and validation for admin school scope", () => {
    const route = read("backend/routes/collaboration.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("parseAdminCollaborationParticipantIds");
    expect(route).toContain("validate(collaborationListSchema)");
    expect(route).toContain("validate(collaborationIdSchema)");
    expect(route).toContain("validate(collaborationCreateSchema)");
    expect(route).toContain("validate(collaborationUpdateSchema)");
    expect(route).toContain("assertParticipantsBelongToSchool");
    expect(route).toContain("participant_count");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain("data: deleteResult(req.params.id)");
    expect(route).not.toContain("results:");
    expect(route).not.toContain('message: "Collaboration room deleted"');
    expect(route).not.toContain("SELECT *");

    expect(validations).toContain("export const collaborationListSchema");
    expect(validations).toContain("export const collaborationIdSchema");
    expect(validations).toContain("export const collaborationCreateSchema");
    expect(validations).toContain("export const collaborationUpdateSchema");
    expect(validations).toContain("adminCollaborationStatuses");
    expect(validations).toContain("At least one collaboration room field is required");
  });
});
