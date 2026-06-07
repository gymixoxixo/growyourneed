import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminCertificate,
  AdminCertificateCreatePayload,
  AdminCertificateDeleteResponse,
  AdminCertificateFilters,
  AdminCertificateListResponse,
  AdminCertificateResponse,
  AdminCertificateStatus,
  AdminCertificateTemplate,
  AdminCertificateTemplateCreatePayload,
  AdminCertificateTemplateDeleteResponse,
  AdminCertificateTemplateListResponse,
  AdminCertificateTemplateResponse,
  AdminCertificateTemplateUpdatePayload,
  AdminCertificateUpdatePayload,
} from "../../../shared/admin-credentials";
import apiClient from "../../lib/api-client";

export type Certificate = AdminCertificate;
export type CertificateStatus = AdminCertificateStatus;
export type CertificateTemplate = AdminCertificateTemplate;
export type CreateCertificatePayload = AdminCertificateCreatePayload;
export type UpdateCertificatePayload = AdminCertificateUpdatePayload;
export type CreateCertificateTemplatePayload =
  AdminCertificateTemplateCreatePayload;
export type UpdateCertificateTemplatePayload =
  AdminCertificateTemplateUpdatePayload;

function certificateFiltersKey(filters?: AdminCertificateFilters) {
  return {
    student_id: filters?.student_id ?? "",
    type: filters?.type ?? "",
    status: filters?.status ?? "",
  };
}

function certificateParams(filters?: AdminCertificateFilters) {
  const params: AdminCertificateFilters = {};
  if (filters?.student_id) params.student_id = filters.student_id;
  if (filters?.type) params.type = filters.type;
  if (filters?.status) params.status = filters.status;
  return params;
}

export function useCertificates(filters?: AdminCertificateFilters) {
  return useQuery<AdminCertificate[]>({
    queryKey: ["certificates", certificateFiltersKey(filters)],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminCertificateListResponse>(
        "/certificates",
        { params: certificateParams(filters) },
      );
      return data.data;
    },
  });
}

export function useIssueCertificate() {
  const queryClient = useQueryClient();
  return useMutation<AdminCertificate, Error, AdminCertificateCreatePayload>({
    mutationFn: async (certificate) => {
      const { data } = await apiClient.post<AdminCertificateResponse>(
        "/certificates",
        certificate,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["certificates"] }),
  });
}

export function useUpdateCertificate() {
  const queryClient = useQueryClient();
  return useMutation<AdminCertificate, Error, AdminCertificateUpdatePayload>({
    mutationFn: async ({ id, ...certificate }) => {
      const { data } = await apiClient.put<AdminCertificateResponse>(
        `/certificates/${id}`,
        certificate,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["certificates"] }),
  });
}

export function useDeleteCertificate() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminCertificateDeleteResponse>(
        `/certificates/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["certificates"] }),
  });
}

export function useCertificateTemplates() {
  return useQuery<AdminCertificateTemplate[]>({
    queryKey: ["certificate-templates"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminCertificateTemplateListResponse>(
          "/certificates/templates/list",
        );
      return data.data;
    },
  });
}

export function useCreateCertificateTemplate() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminCertificateTemplate,
    Error,
    AdminCertificateTemplateCreatePayload
  >({
    mutationFn: async (payload) => {
      const { data } =
        await apiClient.post<AdminCertificateTemplateResponse>(
          "/certificates/templates",
          payload,
        );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["certificate-templates"] }),
  });
}

export function useUpdateCertificateTemplate() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminCertificateTemplate,
    Error,
    AdminCertificateTemplateUpdatePayload
  >({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<AdminCertificateTemplateResponse>(
        `/certificates/templates/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["certificate-templates"] }),
  });
}

export function useDeleteCertificateTemplate() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } =
        await apiClient.delete<AdminCertificateTemplateDeleteResponse>(
          `/certificates/templates/${id}`,
        );
      return data.data.id;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["certificate-templates"] }),
  });
}
