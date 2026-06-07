import type { FooterAppDataForId, FooterAppId } from "../../types/footer-apps";
import { useFooterAppQuery } from "../footer-apps/useFooterApps";

export function useStudentFooterApp<TAppId extends FooterAppId>(
  appId: TAppId,
) {
  return useFooterAppQuery("student", appId);
}

export type StudentFooterAppQueryResult<TAppId extends FooterAppId> =
  ReturnType<typeof useStudentFooterApp<TAppId>>;

export type StudentFooterAppData<TAppId extends FooterAppId> =
  FooterAppDataForId<TAppId>;
