import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminAlumni,
  AdminAlumniCreatePayload,
  AdminAlumniDeleteResponse,
  AdminAlumniDetailResponse,
  AdminAlumniDonation,
  AdminAlumniDonationCreatePayload,
  AdminAlumniDonationListResponse,
  AdminAlumniDonationResponse,
  AdminAlumniFilters,
  AdminAlumniListResponse,
  AdminAlumniResponse,
  AdminAlumniStatsResponse,
  AdminAlumniUpdatePayload,
} from "../../../shared/admin-alumni";
import apiClient from "../../lib/api-client";

export type Alumni = AdminAlumni;
export type AlumniDonation = AdminAlumniDonation;
export type CreateAlumniPayload = AdminAlumniCreatePayload;
export type UpdateAlumniPayload = AdminAlumniUpdatePayload;
export type CreateDonationPayload = AdminAlumniDonationCreatePayload;

export const adminAlumniQueryKeys = {
  root: ["alumni"] as const,
  list: (filters?: AdminAlumniFilters) =>
    ["alumni", "list", filters ?? {}] as const,
  detail: (id: string) => ["alumni", "detail", id] as const,
  donations: (alumniId: string) => ["alumni", "donations", alumniId] as const,
  stats: ["alumni", "stats"] as const,
};

export function useAlumni(filters?: AdminAlumniFilters) {
  return useQuery({
    queryKey: adminAlumniQueryKeys.list(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminAlumniListResponse>("/alumni", {
        params: filters,
      });
      return data.data;
    },
  });
}

export function useAlumniDetail(id: string) {
  return useQuery({
    queryKey: adminAlumniQueryKeys.detail(id),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminAlumniDetailResponse>(
        `/alumni/${id}`,
      );
      return data.data;
    },
    enabled: id.length > 0,
  });
}

export function useCreateAlumni() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: AdminAlumniCreatePayload) => {
      const { data } = await apiClient.post<AdminAlumniResponse>(
        "/alumni",
        payload,
      );
      return data.data;
    },
    onSuccess: (alumni) => {
      qc.invalidateQueries({ queryKey: adminAlumniQueryKeys.root });
      qc.invalidateQueries({ queryKey: adminAlumniQueryKeys.stats });
      qc.setQueryData(adminAlumniQueryKeys.detail(alumni.id), alumni);
    },
  });
}

export function useUpdateAlumni() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: { id: string } & AdminAlumniUpdatePayload) => {
      const { data } = await apiClient.put<AdminAlumniResponse>(
        `/alumni/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: (alumni) => {
      qc.invalidateQueries({ queryKey: adminAlumniQueryKeys.root });
      qc.invalidateQueries({ queryKey: adminAlumniQueryKeys.stats });
      qc.setQueryData(adminAlumniQueryKeys.detail(alumni.id), alumni);
    },
  });
}

export function useDeleteAlumni() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<AdminAlumniDeleteResponse>(
        `/alumni/${id}`,
      );
      return data.data;
    },
    onSuccess: ({ id }) => {
      qc.invalidateQueries({ queryKey: adminAlumniQueryKeys.root });
      qc.invalidateQueries({ queryKey: adminAlumniQueryKeys.stats });
      qc.removeQueries({ queryKey: adminAlumniQueryKeys.detail(id) });
      qc.removeQueries({ queryKey: adminAlumniQueryKeys.donations(id) });
    },
  });
}

export function useAlumniDonations(alumniId: string) {
  return useQuery({
    queryKey: adminAlumniQueryKeys.donations(alumniId),
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminAlumniDonationListResponse>(
          `/alumni/${alumniId}/donations`,
        );
      return data.data;
    },
    enabled: alumniId.length > 0,
  });
}

export function useCreateAlumniDonation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      alumniId,
      ...payload
    }: { alumniId: string } & AdminAlumniDonationCreatePayload) => {
      const { data } = await apiClient.post<AdminAlumniDonationResponse>(
        `/alumni/${alumniId}/donations`,
        payload,
      );
      return data.data;
    },
    onSuccess: (donation) => {
      qc.invalidateQueries({ queryKey: adminAlumniQueryKeys.root });
      qc.invalidateQueries({ queryKey: adminAlumniQueryKeys.stats });
      qc.invalidateQueries({
        queryKey: adminAlumniQueryKeys.donations(donation.alumni_id),
      });
      qc.invalidateQueries({
        queryKey: adminAlumniQueryKeys.detail(donation.alumni_id),
      });
    },
  });
}

export function useAlumniStats() {
  return useQuery({
    queryKey: adminAlumniQueryKeys.stats,
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminAlumniStatsResponse>("/alumni/stats/summary");
      return data.data;
    },
  });
}
