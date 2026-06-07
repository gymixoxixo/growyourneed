import type { FooterAppDataForId, FooterAppId } from "../../types/footer-apps";
import { useFooterAppQuery } from "../footer-apps/useFooterApps";

export function useTeacherFooterApp<TAppId extends FooterAppId>(
  appId: TAppId,
) {
  return useFooterAppQuery("teacher", appId);
}

export type TeacherFooterAppQueryResult<TAppId extends FooterAppId> =
  ReturnType<typeof useTeacherFooterApp<TAppId>>;

export type TeacherFooterAppData<TAppId extends FooterAppId> =
  FooterAppDataForId<TAppId>;
