import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function assertSharedNotificationContracts() {
  const shared = read("shared/notifications.ts");
  const adminHook = read("apps/web/src/hooks/admin-school/useNotifications.ts");
  const individualHook = read("apps/web/src/hooks/individual/useIndividualNotifications.ts");
  const panel = read("apps/web/src/components/NotificationCenterPanel.tsx");
  const individualTypes = read("apps/web/src/types/individual.ts");
  const platform = read("shared/platform.ts");
  const nativeConfirmCall = ["window", "confirm"].join(".");
  const nativePromptCall = ["window", "prompt"].join(".");

  expect(shared).toContain("notificationTypes");
  expect(shared).toContain("NotificationItem");
  expect(shared).toContain("NotificationListResponse");
  expect(shared).toContain("NotificationActionResponse");

  expect(adminHook).toContain("../../../shared/notifications");
  expect(adminHook).toContain("readAuthToken");
  expect(adminHook).toContain("AUTH_SESSION_EVENT");
  expect(adminHook).not.toContain("localStorage.getItem");
  expect(adminHook).toContain("NotificationListResponse");
  expect(adminHook).toContain("NotificationReadAllResponse");
  expect(adminHook).toContain("NotificationActionResponse");
  expect(adminHook).toContain("data.data.id");
  expect(adminHook).toContain("useDeleteNotification");
  expect(adminHook).not.toContain('apiClient.get("/notifications")');
  expect(adminHook).not.toContain("await apiClient.delete(`/notifications/${id}`)");

  expect(individualHook).toContain("../../../shared/notifications");
  expect(individualHook).toContain("NotificationListResponse");
  expect(individualHook).toContain("NotificationActionResponse");
  expect(individualHook).toContain("NotificationReadAllResponse");
  expect(individualTypes).toContain("NotificationItem");

  expect(panel).toContain("NotificationItem");
  expect(panel).toContain("export type NotificationCenterItem = NotificationItem");
  expect(panel).toContain("ConfirmModal");
  expect(panel).toContain("useDeleteNotification");
  expect(panel).toContain("deletePendingId");
  expect(panel).toContain("requestDelete: setNotificationToDelete");
  expect(panel).toContain("onDelete={deleteController.requestDelete}");
  expect(panel).toContain("getSafeNotificationLink");
  expect(panel).toContain("isExternalNotificationLink");
  expect(panel).toContain("navigate(safeHref)");
  expect(panel).not.toContain(nativeConfirmCall);
  expect(panel).not.toContain(nativePromptCall);
  expect(platform).toContain("NotificationRealtimePayload");
}

function assertNotificationRouteHardening() {
  const route = read("backend/routes/notifications.ts");
  const validations = read("backend/validations/index.ts");

  expect(route).toContain("validate(notificationListSchema)");
  expect(route).toContain("validate(notificationIdParamSchema)");
  expect(route).toContain("validate(notificationReadAllSchema)");
  expect(route).toContain("validate(createNotificationSchema)");
  expect(route).toContain("notificationCreateBodySchema.parse(req.body)");
  expect(route).toContain("getScopedNotificationRecipient");
  expect(route).toContain("Notification recipient not found");
  expect(route).toContain('res.json({ status: "success", data: { id: req.params.id } })');
  expect(route).toContain('res.json({ status: "success", data: { updated: true } })');
  expect(route).not.toContain("SELECT *");

  expect(validations).toContain("export const notificationCreateBodySchema");
  expect(validations).toContain("export const notificationListSchema");
  expect(validations).toContain("export const notificationReadAllSchema");
  expect(validations).toContain("export const notificationIdParamSchema");
  expect(validations).toContain("export const createNotificationSchema");
  expect(validations).toContain("notificationTypes");
  expect(validations).toContain("notificationLinkMaxLength");
}

describe("admin notification wires", () => {
  it("uses shared notification contracts across hooks and the shared panel", () => {
    assertSharedNotificationContracts();
  });

  it("hardens notification routes with strict validation and scoped mutations", () => {
    assertNotificationRouteHardening();
  });
});
