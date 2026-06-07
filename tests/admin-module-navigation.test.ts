import { describe, expect, it } from "vitest";
import {
  createAdminModuleState,
  getFirstVisibleAdminRoute,
  getVisibleAdminSubpageKeys,
  isAdminPageVisible,
  isAdminPathEnabled,
  type AdminHeaderKeyMap,
} from "../src/lib/admin-module-navigation";
import { platformModuleCatalog } from "../shared/modules";

const headerKeysByPage: AdminHeaderKeyMap = {
  Dashboard: ["overview"],
  Finance: ["budget", "invoices"],
  Settings: ["general", "notifications", "webhooks", "modules"],
  "Platform Core": ["profiles", "announcements", "assets"],
};

describe("admin module navigation policy", () => {
  it("keeps navigation open while module config is still loading", () => {
    const state = createAdminModuleState(undefined, false);

    expect(isAdminPageVisible("Finance", headerKeysByPage, state)).toBe(true);
    expect(isAdminPathEnabled("/finance/invoices", headerKeysByPage, state)).toBe(
      true,
    );
  });

  it("hides disabled page modules and redirects direct URLs", () => {
    const state = createAdminModuleState(
      platformModuleCatalog.map((module) => ({
        key: module.key,
        is_enabled: module.key !== "finance",
      })),
      true,
    );

    expect(isAdminPageVisible("Finance", headerKeysByPage, state)).toBe(false);
    expect(isAdminPathEnabled("/finance/invoices", headerKeysByPage, state)).toBe(
      false,
    );
    expect(getFirstVisibleAdminRoute(headerKeysByPage, state, "Finance")).toBe(
      "/dashboard/overview",
    );
  });

  it("hides disabled subnav modules while leaving Settings and unmapped admin tools available", () => {
    const state = createAdminModuleState(
      platformModuleCatalog.map((module) => ({
        key: module.key,
        is_enabled:
          module.key !== "notifications" &&
          module.key !== "webhooks" &&
          module.key !== "assets",
      })),
      true,
    );

    expect(isAdminPageVisible("Settings", headerKeysByPage, state)).toBe(true);
    expect(
      getVisibleAdminSubpageKeys("Settings", headerKeysByPage.Settings, state),
    ).toEqual(["general", "modules"]);
    expect(
      getVisibleAdminSubpageKeys(
        "Platform Core",
        headerKeysByPage["Platform Core"],
        state,
      ),
    ).toEqual(["profiles"]);
    expect(
      isAdminPathEnabled("/settings/webhooks", headerKeysByPage, state),
    ).toBe(false);
    expect(
      isAdminPathEnabled("/settings/modules", headerKeysByPage, state),
    ).toBe(true);
  });
});
