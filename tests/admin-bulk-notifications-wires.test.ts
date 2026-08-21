import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin bulk notifications wires", () => {
  it("uses shared contracts and typed response envelopes in the hook", () => {
    const shared = read("shared/bulk-notifications.ts");
    const hook = read("apps/web/src/hooks/admin-school/useBulkNotifications.ts");

    expect(shared).toContain("BulkNotificationSuccessResponse");
    expect(shared).toContain("BulkNotificationListResponse");
    expect(shared).toContain("BulkNotificationDeleteResponse");
    expect(shared).toContain("BulkNotificationEditableStatus");
    expect(shared).toContain("bulkNotificationTitleMaxLength");
    expect(shared).toContain("bulkNotificationMessageMaxLength");

    expect(hook).toContain("../../../shared/bulk-notifications");
    expect(hook).toContain("BulkNotificationListResponse");
    expect(hook).toContain("BulkNotificationMutationResponse");
    expect(hook).toContain("BulkNotificationDeleteResponse");
    expect(hook).toContain("BulkNotificationSendResponse");
    expect(hook).toContain("bulkNotificationFiltersKey");
    expect(hook).toContain("return data.data.id");
    expect(hook).not.toContain("interface ApiSuccessResponse");
    expect(hook).not.toContain("new URLSearchParams");
    expect(hook).not.toContain("query ? `?");
  });

  it("hardens the backend route and validation contract", () => {
    const route = read("backend/routes/bulk-notifications.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain("router.use(protect)");
    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("validate(bulkNotificationFilterSchema)");
    expect(route).toContain("validate(bulkNotificationUpdateSchema)");
    expect(route).toContain("normalizeScheduledAt");
    expect(route).toContain('res.json({ status: "success", data: { id: req.params.id } })');
    expect(route).not.toContain('res.json({ status: "success", data: null })');
    expect(route).not.toContain(["SELECT", "*"].join(" "));

    expect(validations).toContain("isValidBulkNotificationScheduledAt");
    expect(validations).toContain("bulkNotificationIdParamsSchema");
    expect(validations).toContain('uuid("Invalid notification ID")');
    expect(validations).toContain("bulkNotificationTitleMaxLength");
    expect(validations).toContain("bulkNotificationMessageMaxLength");
    expect(validations).toContain("bulkNotificationEmptyQuerySchema");
    expect(validations).toContain("At least one bulk notification field is required");
    expect(validations).toContain(".strict()");
  });

  it("wires the admin page to real mutations, cancellation, and truthful errors", () => {
    const page = read("apps/web/src/pages/admin-school/BulkNotifications/Notifications.tsx");

    expect(page).toContain("useTranslation");
    expect(page).toContain("useBulkNotifications()");
    expect(page).toContain("BulkNotificationFilters");
    expect(page).toContain("activeBulkNotificationFilters");
    expect(page).toContain("channelFilter");
    expect(page).toContain("setChannelFilter");
    expect(page).toContain("useBulkNotifications(activeBulkNotificationFilters)");
    expect(page).toContain("admin_notifications.channel_filter");
    expect(page).toContain("none_found_for_channel");
    expect(page).toContain("useUpdateBulkNotification");
    expect(page).toContain("useDeleteBulkNotification");
    expect(page).toContain("BulkNotificationEditableStatus");
    expect(page).toContain('key: "cancelled"');
    expect(page).toContain("EDITABLE_STATUS_OPTIONS");
    expect(page).toContain("canEditNotification");
    expect(page).toContain("canSendNotification");
    expect(page).toContain("<Pencil");
    expect(page).toContain("mutationErrorMessage");
    expect(page).toContain("onRetry");
    expect(page).toContain("loading={remove.isPending}");
    expect(page).not.toContain("catch {");
    expect(page).not.toContain('toast.error("Failed")');
    expect(page).not.toContain("Math.random");
    expect(page).not.toContain("localStorage");
  });
});
