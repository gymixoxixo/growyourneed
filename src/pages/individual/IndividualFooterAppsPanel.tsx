import FooterAppsPanel from "../../footer-apps/FooterAppsPanel";
import type { FooterAppId } from "../../types/footer-apps";
import {
  individualFooterAppConfigs,
  type FooterAppConfig,
} from "./footer-apps";

export default function IndividualFooterAppsPanel({
  appConfigs,
  appId,
  activeTabId,
}: {
  appConfigs?: Record<FooterAppId, FooterAppConfig>;
  appId: FooterAppId;
  activeTabId?: string;
}) {
  return (
    <FooterAppsPanel
      appConfigs={appConfigs ?? individualFooterAppConfigs}
      appId={appId}
      activeTabId={activeTabId}
    />
  );
}
