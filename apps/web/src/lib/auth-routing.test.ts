import { describe, expect, it } from "vitest";

import { getDefaultRouteForUser } from "./auth-routing";

describe("getDefaultRouteForUser", () => {
  it("routes authenticated workspace roles to their scoped landing pages", () => {
    expect(getDefaultRouteForUser({ role: "individual" })).toBe("/i/home/overview");
    expect(getDefaultRouteForUser({ role: "teacher" })).toBe("/t/today/command-center");
    expect(getDefaultRouteForUser({ role: "student" })).toBe("/s/today/command-center");
    expect(getDefaultRouteForUser({ role: "parent" })).toBe("/p/dashboard/overview");
    expect(getDefaultRouteForUser({ role: "admin" })).toBe("/dashboard/overview");
  });

  it("keeps provider access restricted to provider owner accounts", () => {
    expect(getDefaultRouteForUser({ role: "provider", is_super_admin: 1 })).toBe(
      "/pv/overview/dashboard",
    );
    expect(getDefaultRouteForUser({ role: "provider", is_super_admin: 0 })).toBe("/login");
  });
});
