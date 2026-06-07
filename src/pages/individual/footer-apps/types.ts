import type { LucideIcon } from "lucide-react";
import type { ComponentType } from "react";
import type {
  FooterAppId,
  FooterAppWorkspaceRole,
} from "../../../types/footer-apps";
import type { FooterAppApiRole } from "../../../hooks/footer-apps/useFooterApps";
import type { FooterAppIconComponent } from "../../../footer-apps/icons";

export type FooterAppTone =
  | "indigo"
  | "violet"
  | "amber"
  | "rose"
  | "sky"
  | "emerald";

export interface FooterAppTab {
  id: string;
  label: string;
  icon: LucideIcon;
  description: string;
  route: string;
}

export interface FooterAppRuntime {
  workspaceRole: FooterAppWorkspaceRole;
  apiRole: FooterAppApiRole;
  routePrefix: string;
  settingsRoute: string;
}

export interface FooterAppViewProps {
  activeTab: FooterAppTab;
  runtime: FooterAppRuntime;
  selectedSavedItemId?: string | null;
}

export interface FooterAppConfig {
  id: FooterAppId;
  icon: FooterAppIconComponent;
  eyebrow: string;
  title: string;
  description: string;
  tone: FooterAppTone;
  routeBase: string;
  settingsRoute: string;
  runtime: FooterAppRuntime;
  tabs: FooterAppTab[];
  Component: ComponentType<FooterAppViewProps>;
}
