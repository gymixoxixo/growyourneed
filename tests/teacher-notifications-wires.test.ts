import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("teacher notification wires", () => {
  it("wires the Teacher shell notification button to real teacher notification data", () => {
    const app = read("apps/web/src/pages/teacher/TeacherApp.tsx");

    expect(app).toContain("useTeacherNotifications");
    expect(app).toContain("useRealtimeTeacherNotifications");
    expect(app).toContain("shellNotifications.filter");
    expect(app).toContain("unreadNotificationCount > 0");
    expect(app).toContain("aria-label={notificationButtonLabel}");
    expect(app).toContain("<TeacherNotificationCenterPanel");
    expect(app).toContain('variant="drawer"');
    expect(app).not.toContain('aria-label="Open notifications"');
    expect(app).not.toContain(
      '<span className="absolute -top-0.5 -inset-e-0.5 w-1.5 h-1.5 xl:w-2 xl:h-2 bg-red-500 rounded-full border-2 border-gray-100" />',
    );
  });

  it("uses a teacher-specific panel with shared notification view contracts and real delete confirmation", () => {
    const panel = read("apps/web/src/pages/teacher/TeacherNotificationCenterPanel.tsx");
    const nativeConfirmCall = ["window", "confirm"].join(".");
    const nativePromptCall = ["window", "prompt"].join(".");

    expect(panel).toContain("NotificationCenterPanelView");
    expect(panel).toContain("NotificationCenterItem");
    expect(panel).toContain("ConfirmModal");
    expect(panel).toContain("useTeacherNotifications");
    expect(panel).toContain("useMarkTeacherNotificationRead");
    expect(panel).toContain("useMarkAllTeacherNotificationsRead");
    expect(panel).toContain("useDeleteTeacherNotification");
    expect(panel).toContain("getSafeNotificationLink");
    expect(panel).toContain("isExternalNotificationLink");
    expect(panel).toContain("navigate(safeHref)");
    expect(panel).not.toContain(nativeConfirmCall);
    expect(panel).not.toContain(nativePromptCall);
  });

  it("keeps teacher notification hooks on the shared notifications API contract", () => {
    const hook = read("apps/web/src/hooks/teacher/useTeacherNotifications.ts");
    const barrel = read("apps/web/src/hooks/teacher/index.ts");

    expect(hook).toContain("../../../shared/notifications");
    expect(hook).toContain("NotificationListResponse");
    expect(hook).toContain("NotificationActionResponse");
    expect(hook).toContain("NotificationReadAllResponse");
    expect(hook).toContain("TEACHER_NOTIFICATIONS_QUERY_KEY");
    expect(hook).toContain('apiClient.get<NotificationListResponse>("/notifications")');
    expect(hook).toContain("apiClient.patch<NotificationActionResponse>");
    expect(hook).toContain("apiClient.delete<NotificationActionResponse>");
    expect(hook).toContain("useSocket");
    expect(barrel).toContain('export * from "./useTeacherNotifications"');
  });
});
