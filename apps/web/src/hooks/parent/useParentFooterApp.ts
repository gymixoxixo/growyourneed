import type { FooterAppDataForId, FooterAppId } from "../../types/footer-apps";
import { useFooterAppQuery } from "../footer-apps/useFooterApps";

export function useParentFooterApp<TAppId extends FooterAppId>(appId: TAppId) {
  return useFooterAppQuery("parent", appId);
}

export type ParentFooterAppQueryResult<TAppId extends FooterAppId> = ReturnType<
  typeof useParentFooterApp<TAppId>
>;

export type ParentFooterAppData<TAppId extends FooterAppId> = FooterAppDataForId<TAppId>;
