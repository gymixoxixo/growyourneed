import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("parent notification wires", () => {
  it("wires the Parent shell notification button to real parent notification data", () => {
    const app = read("apps/web/src/pages/parent/ParentApp.tsx");

    expect(app).toContain("useParentNotifications");
    expect(app).toContain("useRealtimeParentNotifications");
    expect(app).toContain("shellNotifications.filter");
    expect(app).toContain("unreadNotificationCount > 0");
    expect(app).toContain("aria-label={notificationButtonLabel}");
    expect(app).toContain("<ParentNotificationCenterPanel");
    expect(app).toContain('variant="drawer"');
    expect(app).not.toContain('aria-label="Open notifications"');
  });

  it("uses a parent-specific panel with shared notification view contracts and real delete confirmation", () => {
    const panel = read("apps/web/src/pages/parent/ParentNotificationCenterPanel.tsx");
    const nativeConfirmCall = ["window", "confirm"].join(".");
    const nativePromptCall = ["window", "prompt"].join(".");

    expect(panel).toContain("NotificationCenterPanelView");
    expect(panel).toContain("NotificationCenterItem");
    expect(panel).toContain("ConfirmModal");
    expect(panel).toContain("useParentNotifications");
    expect(panel).toContain("useMarkParentNotificationRead");
    expect(panel).toContain("useMarkAllParentNotificationsRead");
    expect(panel).toContain("useDeleteParentNotification");
    expect(panel).toContain("getSafeNotificationLink");
    expect(panel).toContain("isExternalNotificationLink");
    expect(panel).toContain("navigate(safeHref)");
    expect(panel).not.toContain(nativeConfirmCall);
    expect(panel).not.toContain(nativePromptCall);
  });

  it("keeps parent notification hooks on the shared notifications API contract", () => {
    const hook = read("apps/web/src/hooks/parent/useParentNotifications.ts");
    const barrel = read("apps/web/src/hooks/parent/index.ts");

    expect(hook).toContain("../../../shared/notifications");
    expect(hook).toContain("NotificationListResponse");
    expect(hook).toContain("NotificationActionResponse");
    expect(hook).toContain("NotificationReadAllResponse");
    expect(hook).toContain("PARENT_NOTIFICATIONS_QUERY_KEY");
    expect(hook).toContain('apiClient.get<NotificationListResponse>("/notifications")');
    expect(hook).toContain("apiClient.patch<NotificationActionResponse>");
    expect(hook).toContain("apiClient.delete<NotificationActionResponse>");
    expect(hook).toContain("useSocket");
    expect(barrel).toContain('export * from "./useParentNotifications"');
  });
});
