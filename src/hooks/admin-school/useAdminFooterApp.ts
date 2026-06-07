import type { FooterAppDataForId, FooterAppId } from "../../types/footer-apps";
import { useFooterAppQuery } from "../footer-apps/useFooterApps";

export function useAdminFooterApp<TAppId extends FooterAppId>(
  appId: TAppId,
) {
  return useFooterAppQuery("admin", appId);
}

export type AdminFooterAppQueryResult<TAppId extends FooterAppId> =
  ReturnType<typeof useAdminFooterApp<TAppId>>;

export type AdminFooterAppData<TAppId extends FooterAppId> =
  FooterAppDataForId<TAppId>;
