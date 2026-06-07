import { useQuery } from "@tanstack/react-query";
import type {
  AdminCertificateVerificationResponse,
  AdminCertificateVerificationResult,
  AdminVerifiedCertificate,
  AdminVerifiedCertificateListResponse,
} from "../../../shared/admin-credentials";
import apiClient from "../../lib/api-client";

export type VerifiedCertificate = AdminVerifiedCertificate;
export type CertificateVerificationResult =
  AdminCertificateVerificationResult;

export function useVerifiedCertificates() {
  return useQuery<AdminVerifiedCertificate[]>({
    queryKey: ["verification"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminVerifiedCertificateListResponse>(
          "/verification",
        );
      return data.data;
    },
  });
}

export function useVerifyCertificate(certificateId: string) {
  return useQuery<AdminCertificateVerificationResult>({
    queryKey: ["verification", certificateId],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminCertificateVerificationResponse>(
        `/verification/${certificateId}`,
      );
      return data.data;
    },
    enabled: certificateId.length > 0,
  });
}
