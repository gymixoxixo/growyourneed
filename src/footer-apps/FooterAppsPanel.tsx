import type { FooterAppId } from "../types/footer-apps";
import type { FooterAppConfig } from "../pages/individual/footer-apps";
import { getFooterAppTab } from "../pages/individual/footer-apps";

export default function FooterAppsPanel({
  appConfigs,
  appId,
  activeTabId,
}: {
  appConfigs: Record<FooterAppId, FooterAppConfig>;
  appId: FooterAppId;
  activeTabId?: string;
}) {
  const app = appConfigs[appId];
  const activeTab = getFooterAppTab(appConfigs, appId, activeTabId);

  if (!app || !activeTab) {
    return null;
  }

  const Component = app.Component;

  return <Component activeTab={activeTab} runtime={app.runtime} />;
}
