import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function compactSource(source: string) {
  return source.replace(/\s+/g, " ");
}

describe("admin and provider notification shell wires", () => {
  it("wires the admin shell bell to real school-scoped notification data", () => {
    const app = read("apps/web/src/App.tsx");
    const compactApp = compactSource(app);

    expect(app).toContain("canUseSchoolNotifications");
    expect(app).toContain("useNotifications(");
    expect(compactApp).toContain("useNotifications(canUseSchoolNotifications)");
    expect(app).toContain("useRealtimeNotifications(canUseSchoolNotifications)");
    expect(app).toContain("shellNotifications.filter");
    expect(app).toContain("unreadCount > 0");
    expect(app).toContain("aria-label={notifications.label}");
    expect(app).toContain("notifications.unreadCount > 0");
    expect(app).toContain("<NotificationCenterPanel");
    expect(app).toContain("<NotificationUnavailablePanel");
    expect(app).not.toContain("New notifications available");
    expect(app).not.toContain('aria-label="Open notifications"');
  });

  it("keeps provider owner notifications truthful while the API is school-scoped", () => {
    const providerApp = read("apps/web/src/pages/provider/ProviderApp.tsx");
    const notificationRouteTest = read("tests/notifications.test.ts");

    expect(providerApp).toContain("<NotificationUnavailablePanel");
    expect(providerApp).toContain("Provider notifications unavailable");
    expect(providerApp).toContain("notificationButtonLabel");
    expect(providerApp).not.toContain("useProviderNotifications");
    expect(providerApp).not.toContain("useNotifications");
    expect(providerApp).not.toContain("bg-amber-400");
    expect(providerApp).not.toContain("bg-red-500");

    expect(notificationRouteTest).toContain("providerListRes.status).toBe(403)");
  });

  it("lets notification hooks opt out before calling unsupported scopes", () => {
    const hook = read("apps/web/src/hooks/admin-school/useNotifications.ts");

    expect(hook).toContain("useSocket(enabled = true)");
    expect(hook).toContain("if (!enabled)");
    expect(hook).toContain("useNotifications(enabled = true)");
    expect(hook).toContain("enabled,");
    expect(hook).toContain("useRealtimeNotifications(enabled = true)");
    expect(hook).toContain("useSocket(enabled)");
  });
});
