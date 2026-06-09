import { Navigate, useParams } from "react-router-dom";
import type { FooterAppItem } from "../components/workspace-shell";
import {
  createFooterAppConfigList,
  createFooterAppConfigs,
  type FooterAppConfig,
  type FooterAppRuntime,
  findFooterAppConfigByPath,
  getFooterAppTab,
  isFooterAppId,
} from "../pages/individual/footer-apps";
import type { FooterAppId } from "../types/footer-apps";

export type FooterAppShellRole =
  | "individual"
  | "provider"
  | "teacher"
  | "student"
  | "parent"
  | "admin";

const footerAppRuntimes: Record<FooterAppShellRole, FooterAppRuntime> = {
  individual: {
    workspaceRole: "individual",
    apiRole: "individual",
    routePrefix: "/i",
    settingsRoute: "/i/account/security",
  },
  provider: {
    workspaceRole: "provider",
    apiRole: "provider",
    routePrefix: "/pv",
    settingsRoute: "/pv/settings/profile",
  },
  teacher: {
    workspaceRole: "teacher",
    apiRole: "teacher",
    routePrefix: "/t",
    settingsRoute: "/t/profile/preferences",
  },
  student: {
    workspaceRole: "student",
    apiRole: "student",
    routePrefix: "/s",
    settingsRoute: "/s/profile/preferences",
  },
  parent: {
    workspaceRole: "parent",
    apiRole: "parent",
    routePrefix: "/p",
    settingsRoute: "/p/profile/preferences",
  },
  admin: {
    workspaceRole: "admin",
    apiRole: "admin",
    routePrefix: "/admin",
    settingsRoute: "/settings/general",
  },
};

export const getFooterAppRuntime = (role: FooterAppShellRole) => footerAppRuntimes[role];

export const createFooterAppPlatform = (role: FooterAppShellRole) => {
  const runtime = getFooterAppRuntime(role);
  const appConfigs = createFooterAppConfigs(runtime);
  const appConfigList = createFooterAppConfigList(runtime);
  const footerApps: FooterAppItem[] = appConfigList.map((app) => ({
    id: app.id,
    icon: app.icon,
    label: app.title,
    eyebrow: app.eyebrow,
    route: app.tabs[0]?.route,
    matchPrefixes: [app.routeBase],
  }));

  return {
    runtime,
    appConfigs,
    appConfigList,
    footerApps,
  };
};

export const resolveActiveFooterAppConfig = (
  pathname: string,
  activeItemId: string | null | undefined,
  appConfigs: Record<FooterAppId, FooterAppConfig>,
) => {
  const matchedFooterApp = findFooterAppConfigByPath(pathname, appConfigs);
  if (matchedFooterApp) {
    return matchedFooterApp;
  }

  if (activeItemId && isFooterAppId(activeItemId)) {
    return appConfigs[activeItemId] ?? null;
  }

  return null;
};

export const resolveActiveFooterAppTab = (
  pathname: string,
  activeAppId: FooterAppId | null,
  appConfigs: Record<FooterAppId, FooterAppConfig>,
) => {
  if (!activeAppId) {
    return null;
  }

  const tabId = pathname.split("/").filter(Boolean)[3];
  return getFooterAppTab(appConfigs, activeAppId, tabId);
};

export function FooterAppRouteFallback({
  appConfigs,
  defaultRoute,
}: {
  appConfigs: Record<FooterAppId, FooterAppConfig>;
  defaultRoute: string;
}) {
  const { appId } = useParams<{ appId: string }>();
  const resolvedAppId = appId && isFooterAppId(appId) ? appId : null;
  const fallbackTab = resolvedAppId ? appConfigs[resolvedAppId].tabs[0] : null;

  return <Navigate to={fallbackTab?.route || defaultRoute} replace />;
}
