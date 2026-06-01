import type { FooterAppId } from "../../types/footer-apps";
import { useFooterAppQuery } from "../footer-apps/useFooterApps";

export function useStudentFooterApp<T>(appId: FooterAppId) {
  return useFooterAppQuery<T>("student", appId);
}
