import { describe, expect, it } from "vitest";
import {
  getSafeNotificationLink,
  isExternalNotificationLink,
} from "../src/components/NotificationCenterPanel";

describe("notification link routing", () => {
  it("keeps internal routes and http links but rejects unsafe links", () => {
    expect(getSafeNotificationLink(" /i/home/notifications ")).toBe(
      "/i/home/notifications",
    );
    expect(getSafeNotificationLink(" /s/today/command-center ")).toBe(
      "/s/today/command-center",
    );
    expect(getSafeNotificationLink(" /p/dashboard/overview ")).toBe(
      "/p/dashboard/overview",
    );
    expect(getSafeNotificationLink("https://example.com/path")).toBe(
      "https://example.com/path",
    );
    expect(getSafeNotificationLink("http://example.com/path")).toBe(
      "http://example.com/path",
    );
    expect(getSafeNotificationLink("//example.com/path")).toBeNull();
    expect(getSafeNotificationLink("javascript:alert(1)")).toBeNull();
    expect(getSafeNotificationLink("")).toBeNull();
    expect(getSafeNotificationLink(null)).toBeNull();
  });

  it("detects external notification links", () => {
    expect(isExternalNotificationLink("https://example.com/path")).toBe(true);
    expect(isExternalNotificationLink("http://example.com/path")).toBe(true);
    expect(isExternalNotificationLink("/i/home/notifications")).toBe(false);
    expect(isExternalNotificationLink("/s/today/command-center")).toBe(false);
    expect(isExternalNotificationLink("/p/dashboard/overview")).toBe(false);
  });
});
