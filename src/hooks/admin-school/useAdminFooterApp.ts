import type { FooterAppId } from "../../types/footer-apps";
import { useFooterAppQuery } from "../footer-apps/useFooterApps";

export function useAdminFooterApp<T>(appId: FooterAppId) {
  return useFooterAppQuery<T>("admin", appId);
}
