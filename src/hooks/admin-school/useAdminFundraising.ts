import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminFundraisingCampaign,
  AdminFundraisingCampaignCreatePayload,
  AdminFundraisingCampaignFilters,
  AdminFundraisingCampaignListResponse,
  AdminFundraisingCampaignResponse,
  AdminFundraisingCampaignUpdatePayload,
  AdminFundraisingDeleteResponse,
  AdminFundraisingDonation,
  AdminFundraisingDonationCreatePayload,
  AdminFundraisingDonationListResponse,
  AdminFundraisingDonationResponse,
} from "../../../shared/admin-fundraising";
import apiClient from "../../lib/api-client";

export type FundraisingCampaign = AdminFundraisingCampaign;
export type FundraisingDonation = AdminFundraisingDonation;
export type CreateCampaignPayload = AdminFundraisingCampaignCreatePayload;
export type UpdateCampaignPayload = AdminFundraisingCampaignUpdatePayload & {
  id: string;
};
export type CreateDonationPayload = AdminFundraisingDonationCreatePayload;

export const adminFundraisingQueryKeys = {
  root: ["admin-fundraising"] as const,
  campaigns: (filters?: AdminFundraisingCampaignFilters) =>
    [
      "admin-fundraising",
      "campaigns",
      { status: filters?.status ?? "" },
    ] as const,
  donations: (campaignId: string) =>
    ["admin-fundraising", "campaigns", campaignId, "donations"] as const,
};

function campaignRequestParams(filters?: AdminFundraisingCampaignFilters) {
  return {
    status: filters?.status || undefined,
  };
}

export function useFundraisingCampaigns(
  filters?: AdminFundraisingCampaignFilters,
) {
  return useQuery<AdminFundraisingCampaign[]>({
    queryKey: adminFundraisingQueryKeys.campaigns(filters),
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminFundraisingCampaignListResponse>(
          "/admin/fundraising/campaigns",
          { params: campaignRequestParams(filters) },
        );
      return data.data;
    },
  });
}

export function useCampaignDonations(campaignId: string) {
  return useQuery<AdminFundraisingDonation[]>({
    queryKey: adminFundraisingQueryKeys.donations(campaignId),
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminFundraisingDonationListResponse>(
          `/admin/fundraising/campaigns/${campaignId}/donations`,
        );
      return data.data;
    },
    enabled: campaignId.length > 0,
  });
}

export function useCreateCampaign() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminFundraisingCampaign,
    Error,
    AdminFundraisingCampaignCreatePayload
  >({
    mutationFn: async (payload) => {
      const { data } =
        await apiClient.post<AdminFundraisingCampaignResponse>(
          "/admin/fundraising/campaigns",
          payload,
        );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: adminFundraisingQueryKeys.root,
      }),
  });
}

export function useUpdateCampaign() {
  const queryClient = useQueryClient();
  return useMutation<AdminFundraisingCampaign, Error, UpdateCampaignPayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<AdminFundraisingCampaignResponse>(
        `/admin/fundraising/campaigns/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: adminFundraisingQueryKeys.root,
      }),
  });
}

export function useDeleteCampaign() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminFundraisingDeleteResponse>(
        `/admin/fundraising/campaigns/${id}`,
      );
      return data.data.id;
    },
    onSuccess: (_id, campaignId) => {
      queryClient.invalidateQueries({
        queryKey: adminFundraisingQueryKeys.root,
      });
      queryClient.removeQueries({
        queryKey: adminFundraisingQueryKeys.donations(campaignId),
      });
    },
  });
}

export function useAddDonation() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminFundraisingDonation,
    Error,
    AdminFundraisingDonationCreatePayload
  >({
    mutationFn: async ({ campaign_id, ...payload }) => {
      const { data } = await apiClient.post<AdminFundraisingDonationResponse>(
        `/admin/fundraising/campaigns/${campaign_id}/donations`,
        payload,
      );
      return data.data;
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({
        queryKey: adminFundraisingQueryKeys.root,
      });
      queryClient.invalidateQueries({
        queryKey: adminFundraisingQueryKeys.donations(vars.campaign_id),
      });
    },
  });
}
