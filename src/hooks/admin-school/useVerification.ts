import { useQuery } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type { VerifiedCertificate, CertificateVerificationResult } from '../../types';

export function useVerifiedCertificates() {
  return useQuery<VerifiedCertificate[]>({
    queryKey: ['verification'],
    queryFn: async () => {
      const { data } = await apiClient.get('/verification');
      return data.data;
    },
  });
}

export function useVerifyCertificate(certificateId: string) {
  return useQuery<CertificateVerificationResult>({
    queryKey: ['verification', certificateId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/verification/${certificateId}`);
      return data.data;
    },
    enabled: !!certificateId,
  });
}
