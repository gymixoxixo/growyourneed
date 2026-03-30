import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type {
  Certificate,
  CertificateTemplate,
  CreateCertificatePayload,
  UpdateCertificatePayload,
} from "../../types";

export function useCertificates() {
  return useQuery<Certificate[]>({
    queryKey: ["certificates"],
    queryFn: async () => {
      const { data } = await apiClient.get("/certificates");
      return data.data;
    },
  });
}

export function useIssueCertificate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (certificate: CreateCertificatePayload) => {
      const { data } = await apiClient.post("/certificates", certificate);
      return data.data as Certificate;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["certificates"] }),
  });
}

export function useUpdateCertificate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...certificate }: UpdateCertificatePayload) => {
      const { data } = await apiClient.put(`/certificates/${id}`, certificate);
      return data.data as Certificate;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["certificates"] }),
  });
}

export function useDeleteCertificate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/certificates/${id}`);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["certificates"] }),
  });
}

// ── Certificate Templates ──
export function useCertificateTemplates() {
  return useQuery<CertificateTemplate[]>({
    queryKey: ["certificate-templates"],
    queryFn: async () => {
      const { data } = await apiClient.get("/certificates/templates/list");
      return data.data;
    },
  });
}

export function useCreateCertificateTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      name: string;
      type?: string;
      description?: string;
      content?: string;
    }) => {
      const { data } = await apiClient.post("/certificates/templates", payload);
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["certificate-templates"] }),
  });
}

export function useDeleteCertificateTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/certificates/templates/${id}`);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["certificate-templates"] }),
  });
}
