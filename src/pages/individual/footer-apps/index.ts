import { bookingFooterAppConfig } from "./booking";
import { foodFooterAppConfig } from "./food";
import { marketFooterAppConfig } from "./market";
import { mediaFooterAppConfig } from "./media";
import { religionFooterAppConfig } from "./religion";
import { sportFooterAppConfig } from "./sport";
import { studioFooterAppConfig } from "./studio";
import { walletFooterAppConfig } from "./wallet";
import { footerAppIds, type FooterAppId } from "../../../types/footer-apps";
import type { FooterAppConfig, FooterAppRuntime, FooterAppTab } from "./types";

export type {
  FooterAppConfig,
  FooterAppRuntime,
  FooterAppTab,
  FooterAppTone,
  FooterAppViewProps,
} from "./types";
export type { FooterAppId } from "../../../types/footer-apps";

export { footerAppToneClasses } from "./shared";

export const createFooterAppConfigs = (
  runtime: FooterAppRuntime,
): Record<FooterAppId, FooterAppConfig> => ({
  media: mediaFooterAppConfig(runtime),
  studio: studioFooterAppConfig(runtime),
  market: marketFooterAppConfig(runtime),
  food: foodFooterAppConfig(runtime),
  booking: bookingFooterAppConfig(runtime),
  wallet: walletFooterAppConfig(runtime),
  religion: religionFooterAppConfig(runtime),
  sport: sportFooterAppConfig(runtime),
});

export const createFooterAppConfigList = (runtime: FooterAppRuntime) =>
  Object.values(createFooterAppConfigs(runtime));

const individualFooterAppRuntime: FooterAppRuntime = {
  workspaceRole: "individual",
  apiRole: "individual",
  routePrefix: "/i",
  settingsRoute: "/i/account/security",
};

export const individualFooterAppConfigs =
  createFooterAppConfigs(individualFooterAppRuntime);

export const individualFooterAppConfigList = createFooterAppConfigList(
  individualFooterAppRuntime,
);

export const isFooterAppId = (value: string): value is FooterAppId =>
  (footerAppIds as readonly string[]).includes(value);

export const isIndividualFooterAppId = isFooterAppId;

export const findFooterAppConfigByPath = (
  pathname: string,
  appConfigs: Record<FooterAppId, FooterAppConfig> = individualFooterAppConfigs,
) =>
  Object.values(appConfigs).find((app) =>
    pathname === app.routeBase || pathname.startsWith(`${app.routeBase}/`),
  ) ?? null;

export function getFooterAppTab(
  appConfigs: Record<FooterAppId, FooterAppConfig>,
  appId: FooterAppId,
  tabId: string | null | undefined,
): FooterAppTab | null;
export function getFooterAppTab(
  appId: FooterAppId,
  tabId: string | null | undefined,
): FooterAppTab | null;
export function getFooterAppTab(
  appConfigsOrAppId: FooterAppId | Record<FooterAppId, FooterAppConfig>,
  appIdOrTabId: FooterAppId | string | null | undefined,
  maybeTabId?: string | null | undefined,
): FooterAppTab | null {
  const appConfigs =
    typeof appConfigsOrAppId === "string"
      ? individualFooterAppConfigs
      : appConfigsOrAppId;
  const appId =
    typeof appConfigsOrAppId === "string"
      ? appConfigsOrAppId
      : (appIdOrTabId as FooterAppId);
  const tabId =
    typeof appConfigsOrAppId === "string" ? appIdOrTabId : maybeTabId;
  const app = appConfigs[appId];
  if (!app) {
    return null;
  }

  return app.tabs.find((tab) => tab.id === tabId) ?? app.tabs[0] ?? null;
}
