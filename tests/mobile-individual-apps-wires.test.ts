import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

function expectSharedIndividualAppContracts(
  app: string,
  accountProfile: string,
  individual: string,
  footerApps: string,
): void {
  expect(accountProfile).toContain("export const accountProfileRoles = [");
  expect(individual).toContain("export interface HelpArticle");
  expect(footerApps).toContain("type WalletAppData as IndividualWalletAppData");
  expect(footerApps).toContain("type BookingAppData as IndividualBookingAppData");
  expect(app).toContain("IndividualAppsWorkflowSnapshot");
  expect(app).toContain("IndividualWalletAppData");
  expect(app).toContain("IndividualBookingAppData");
  expect(app).toContain("HelpArticle");
  expect(app).toContain("IndividualHelpCategorySummary");
  expect(app).toContain("AccountProfile");
}

function expectStrictIndividualAppParsers(app: string): void {
  expect(app).toContain("function parseAccountProfile");
  expect(app).toContain("function parseIndividualWalletAppData");
  expect(app).toContain("function parseIndividualBookingAppData");
  expect(app).toContain("function parseIndividualHelpArticle");
  expect(app).toContain("function parseIndividualHelpCategorySummary");
  expect(app).toContain("function parseFooterAppProviderStatus");
  expect(app).toContain("function parseFooterVisualCard");
  expect(app).toContain("function parseFooterStatusRow");
  expect(app).toContain("isOneOf(role, accountProfileRoles)");
  expect(app).toContain("isOneOf(state, footerAppProviderStates)");
  expect(app).toContain("isOneOf(tone, footerAppTones)");
  expect(app).toContain("isOneOf(appId, individualFooterAppIds)");
}

function expectIndividualAppEndpoints(app: string): void {
  expect(app).toContain('request("/individual/apps/wallet")');
  expect(app).toContain('request("/individual/apps/booking")');
  expect(app).toContain('request("/individual/help/articles")');
  expect(app).toContain('request("/individual/help/categories")');
  expect(app).toContain('request("/auth/me")');
  expect(app).toContain('request("/auth/me/stats")');
  expect(app).toContain("mobileIndividualAppsQueryKey(apiBase)");
  expect(app).not.toContain('{ label: "Help", path: "/individual/help" }');
}

function expectNativeIndividualAppRouteAndStates(app: string): void {
  expect(app).toContain('id: "individual-apps"');
  expect(app).toContain("function IndividualAppsWorkflow");
  expect(app).toContain('workflow.id === "individual-apps"');
  expect(app).toContain("<IndividualAppsWorkflow");
  expect(app).toContain(
    "Real individual footer apps, support articles, account profile, and completion signals.",
  );
  expect(app).toContain("Loading individual apps and support.");
  expect(app).toContain("Retry individual apps");
  expect(app).toContain("Wallet metrics will appear here.");
  expect(app).toContain("Booking options will appear here.");
  expect(app).toContain("Published help articles will appear here.");
}

describe("mobile individual apps workflow wiring", () => {
  it("uses shared footer app, help, and account contracts", () => {
    expectSharedIndividualAppContracts(
      read("mobile/App.tsx"),
      read("shared/account-profile.ts"),
      read("shared/individual.ts"),
      read("shared/individual-footer-apps.ts"),
    );
  });

  it("parses individual app responses strictly", () => {
    expectStrictIndividualAppParsers(read("mobile/App.tsx"));
  });

  it("loads individual apps through real individual API endpoints", () => {
    expectIndividualAppEndpoints(read("mobile/App.tsx"));
  });

  it("routes individual apps to a native API-backed screen with truthful states", () => {
    expectNativeIndividualAppRouteAndStates(read("mobile/App.tsx"));
  });
});
