import type React from "react";
import { useLocation } from "react-router-dom";
import Notifications from "../BulkNotifications/Notifications";
import Appearance from "./Appearance";
import Data from "./Data";
import General from "./General";
import Localization from "./Localization";
import Modules from "./Modules";
import Plugins from "./Plugins";
import Security from "./Security";
import StandardsConfig from "./StandardsConfig";
import Webhooks from "./Webhooks";

const componentMap: Record<string, React.ComponentType> = {
  general: General,
  security: Security,
  data: Data,
  localization: Localization,
  appearance: Appearance,
  notifications: Notifications,
  "standards-config": StandardsConfig,
  webhooks: Webhooks,
  modules: Modules,
  plugins: Plugins,
};

export default function SettingsPage() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[1] || "general";
  const Component = componentMap[slug] || componentMap.general;
  return <Component />;
}
