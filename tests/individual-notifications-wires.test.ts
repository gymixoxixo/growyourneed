import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("individual notification wires", () => {
  it("wires the Individual shell notification button to real individual notification data", () => {
    const app = read("apps/web/src/pages/individual/IndividualApp.tsx");

    expect(app).toContain("useIndividualNotifications");
    expect(app).toContain("useRealtimeIndividualNotifications");
    expect(app).toContain("shellNotifications.filter");
    expect(app).toContain("unreadNotificationCount > 0");
    expect(app).toContain("aria-label={notificationButtonLabel}");
    expect(app).toContain("<IndividualNotificationCenterPanel");
    expect(app).toContain('variant="drawer"');
    expect(app).not.toContain('aria-label="Open notifications"');
  });

  it("uses an individual-specific panel with shared notification view contracts and real delete confirmation", () => {
    const panel = read("apps/web/src/pages/individual/IndividualNotificationCenterPanel.tsx");
    const nativeConfirmCall = ["window", "confirm"].join(".");
    const nativePromptCall = ["window", "prompt"].join(".");

    expect(panel).toContain("NotificationCenterPanelView");
    expect(panel).toContain("NotificationCenterItem");
    expect(panel).toContain("ConfirmModal");
    expect(panel).toContain("useIndividualNotifications");
    expect(panel).toContain("useMarkIndividualNotificationRead");
    expect(panel).toContain("useMarkAllIndividualNotificationsRead");
    expect(panel).toContain("useDeleteIndividualNotification");
    expect(panel).toContain("getSafeNotificationLink");
    expect(panel).toContain("isExternalNotificationLink");
    expect(panel).toContain("navigate(safeHref)");
    expect(panel).toContain("onOpenLink={(_notification, href) => openLinkedNotification(href)}");
    expect(panel).not.toContain(nativeConfirmCall);
    expect(panel).not.toContain(nativePromptCall);
  });

  it("keeps individual notification hooks on the shared notifications API contract", () => {
    const hook = read("apps/web/src/hooks/individual/useIndividualNotifications.ts");
    const barrel = read("apps/web/src/hooks/individual/index.ts");
    const cache = read("apps/web/src/hooks/individual/cache.ts");

    expect(hook).toContain("../../../shared/notifications");
    expect(hook).toContain("NotificationListResponse");
    expect(hook).toContain("NotificationActionResponse");
    expect(hook).toContain("NotificationReadAllResponse");
    expect(hook).toContain("individualQueryKeys.notifications()");
    expect(hook).toContain('apiClient.get<NotificationListResponse>("/notifications")');
    expect(hook).toContain("apiClient.patch<NotificationActionResponse>");
    expect(hook).toContain("apiClient.delete<NotificationActionResponse>");
    expect(hook).toContain("useSocket");
    expect(barrel).toContain('export * from "./useIndividualNotifications"');
    expect(cache).toContain("invalidateIndividualNotificationCaches");
    expect(cache).toContain("individualQueryKeys.notifications()");
  });
});
