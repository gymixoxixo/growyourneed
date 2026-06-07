export type {
  BookingAppData,
  FoodAppData,
  FooterAppDataById,
  FooterAppDataForId,
  FooterAppId,
  FooterAppPreference,
  FooterAppPreferenceInput,
  FooterAppProviderStatus,
  FooterAppTabId,
  FooterAppTone,
  FooterChannelCard,
  FooterSavedItem,
  FooterSavedItemInput,
  FooterStatusRow,
  FooterVisualCard,
  FooterAppMetric,
  FooterAppWorkspaceRole,
  MarketAppData,
  MediaAppData,
  ReligionAppData,
  SportAppData,
  StudioAppData,
  WalletAppData,
} from "../../shared/footer-apps";
export {
  footerAppIds,
  footerAppTabIds,
  footerAppWorkspaceRoles,
  isFooterAppId,
  isFooterAppTabId,
} from "../../shared/footer-apps";

export const footerAppQueryKeys = {
  app: (role: string, appId: import("../../shared/footer-apps").FooterAppId) =>
    [role, "footer-apps", appId] as const,
  preference: (
    role: string,
    appId: import("../../shared/footer-apps").FooterAppId,
  ) => [role, "footer-apps", appId, "preference"] as const,
};
