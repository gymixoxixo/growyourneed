import type { FooterAppId } from "../../types/footer-apps";
import { useFooterAppQuery } from "../footer-apps/useFooterApps";

export function useTeacherFooterApp<T>(appId: FooterAppId) {
  return useFooterAppQuery<T>("teacher", appId);
}
