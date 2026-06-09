import { useMemo } from "react";
import { useLocation } from "react-router-dom";
import type { FooterAppConfig } from "../pages/individual/footer-apps";
import { getFooterAppTab } from "../pages/individual/footer-apps";
import type { FooterAppId } from "../types/footer-apps";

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
  const { search } = useLocation();
  const selectedSavedItemId = useMemo(() => {
    const value = new URLSearchParams(search).get("savedItem")?.trim();
    return value && value.length > 0 ? value : null;
  }, [search]);

  if (!(app && activeTab)) {
    return null;
  }

  const Component = app.Component;

  return (
    <Component
      activeTab={activeTab}
      runtime={app.runtime}
      selectedSavedItemId={selectedSavedItemId}
    />
  );
}
