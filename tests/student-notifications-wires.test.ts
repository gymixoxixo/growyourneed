import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("student notification wires", () => {
  it("wires the Student shell notification button to real student notification data", () => {
    const app = read("apps/web/src/pages/student/StudentApp.tsx");

    expect(app).toContain("useStudentNotifications");
    expect(app).toContain("useRealtimeStudentNotifications");
    expect(app).toContain("shellNotifications.filter");
    expect(app).toContain("unreadNotificationCount > 0");
    expect(app).toContain("aria-label={notificationButtonLabel}");
    expect(app).toContain("<StudentNotificationCenterPanel");
    expect(app).toContain('variant="drawer"');
    expect(app).not.toContain('aria-label="Open notifications"');
  });

  it("uses a student-specific panel with shared notification view contracts and real delete confirmation", () => {
    const panel = read("apps/web/src/pages/student/StudentNotificationCenterPanel.tsx");
    const nativeConfirmCall = ["window", "confirm"].join(".");
    const nativePromptCall = ["window", "prompt"].join(".");

    expect(panel).toContain("NotificationCenterPanelView");
    expect(panel).toContain("NotificationCenterItem");
    expect(panel).toContain("ConfirmModal");
    expect(panel).toContain("useStudentNotifications");
    expect(panel).toContain("useMarkStudentNotificationRead");
    expect(panel).toContain("useMarkAllStudentNotificationsRead");
    expect(panel).toContain("useDeleteStudentNotification");
    expect(panel).toContain("getSafeNotificationLink");
    expect(panel).toContain("isExternalNotificationLink");
    expect(panel).toContain("navigate(safeHref)");
    expect(panel).not.toContain(nativeConfirmCall);
    expect(panel).not.toContain(nativePromptCall);
  });

  it("keeps student notification hooks on the shared notifications API contract", () => {
    const hook = read("apps/web/src/hooks/student/useStudentNotifications.ts");
    const barrel = read("apps/web/src/hooks/student/index.ts");

    expect(hook).toContain("../../../shared/notifications");
    expect(hook).toContain("NotificationListResponse");
    expect(hook).toContain("NotificationActionResponse");
    expect(hook).toContain("NotificationReadAllResponse");
    expect(hook).toContain("STUDENT_NOTIFICATIONS_QUERY_KEY");
    expect(hook).toContain('apiClient.get<NotificationListResponse>("/notifications")');
    expect(hook).toContain("apiClient.patch<NotificationActionResponse>");
    expect(hook).toContain("apiClient.delete<NotificationActionResponse>");
    expect(hook).toContain("function markStudentNotificationReadInCache");
    expect(hook).toContain("function markAllStudentNotificationsReadInCache");
    expect(hook).toContain("function removeStudentNotificationFromCache");
    expect(hook).toContain("queryClient.setQueryData<StudentNotification[]>");
    expect(hook).toContain("onSuccess: (notificationId)");
    expect(hook).toContain("useSocket");
    expect(barrel).toContain('export * from "./useStudentNotifications"');
  });
});
