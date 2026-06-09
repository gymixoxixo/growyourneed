import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin announcements wires", () => {
  it("uses shared announcement contracts in hooks and edit-capable page wiring", () => {
    const shared = read("shared/admin-announcements.ts");
    const hook = read("apps/web/src/hooks/admin-school/useAdminOps.ts");
    const page = read("apps/web/src/pages/admin-school/AdminOps/Announcements/index.tsx");
    const modal = read(
      "apps/web/src/pages/admin-school/AdminOps/Announcements/CreateAnnouncementModal.tsx",
    );

    expect(shared).toContain("AdminAnnouncementSuccessResponse");
    expect(shared).toContain("AdminAnnouncement");
    expect(shared).toContain("adminAnnouncementAudiences");
    expect(shared).toContain("adminAnnouncementPriorities");
    expect(shared).toContain("adminAnnouncementStatuses");
    expect(shared).toContain("AdminAnnouncementDeleteResponse");

    expect(hook).toContain("../../../shared/admin-announcements");
    expect(hook).toContain("AnnouncementFilters = AdminAnnouncementFilters");
    expect(hook).toContain("AdminAnnouncementListResponse");
    expect(hook).toContain("AdminAnnouncementResponse");
    expect(hook).toContain("AdminAnnouncementDeleteResponse");
    expect(hook).toContain("params: filters");
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("return data.data as Announcement");

    expect(page).toContain("../../../../../shared/admin-announcements");
    expect(page).toContain("adminAnnouncementAudiences");
    expect(page).toContain("adminAnnouncementPriorities");
    expect(page).toContain("type AnnouncementFilters");
    expect(page).toContain("type Announcement");
    expect(page).toContain("queryFilters");
    expect(page).toContain("useAnnouncements(queryFilters)");
    expect(page).toContain("allQuery");
    expect(page).toContain("audienceFilter");
    expect(page).toContain("priorityFilter");
    expect(page).toContain("isAnnouncementAudience");
    expect(page).toContain("isAnnouncementPriority");
    expect(page).toContain("No announcements match these audience or priority filters");
    expect(page).toContain("openEdit");
    expect(page).toContain("editingItem");
    expect(page).toContain("Edit2");
    expect(page).toContain("announcement={model.modals.editingItem}");
    expect(page).not.toContain("AUDIENCE_ICONS");
    expect(page).not.toContain("sent:");
    expect(page).not.toContain("Ã¢â‚¬â€");

    expect(modal).toContain("useUpdateAnnouncement");
    expect(modal).toContain("announcement?: Announcement | null");
    expect(modal).toContain("adminAnnouncementAudiences");
    expect(modal).toContain("adminAnnouncementPriorities");
    expect(modal).toContain("titleRef.current?.focus()");
    expect(modal).not.toContain("setTimeout");
    expect(modal).not.toContain("payload as CreateAnnouncementPayload");
  });

  it("hardens announcement routes and validation for admin school scope", () => {
    const route = read("backend/routes/announcements.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped access required");
    expect(route).toContain("validate(announcementListSchema)");
    expect(route).toContain("validate(announcementIdSchema)");
    expect(route).toContain("validate(announcementSchema)");
    expect(route).toContain("validate(announcementUpdateSchema)");
    expect(route).toContain("logAsyncFailure");
    expect(route).toContain("Announcement created webhook delivery failed");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain("data: { id: req.params.id }");
    expect(route).not.toContain("results:");
    expect(route).not.toContain('message: "Announcement deleted"');
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain("catch(() => undefined)");

    expect(validations).toContain("export const announcementListSchema");
    expect(validations).toContain("export const announcementIdSchema");
    expect(validations).toContain("adminAnnouncementAudiences");
    expect(validations).toContain("adminAnnouncementPriorities");
    expect(validations).toContain("adminAnnouncementStatuses");
    expect(validations).toContain("At least one announcement field is required");
    expect(validations).toContain("Invalid announcement date");
  });
});
