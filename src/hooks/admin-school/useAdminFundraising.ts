import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface FundraisingCampaign {
  id: string;
  school_id: string;
  title: string;
  description: string | null;
  goal_amount: number;
  raised_amount: number;
  start_date: string;
  end_date: string | null;
  status: "draft" | "active" | "completed" | "cancelled";
  created_at: string;
  updated_at: string;
  donor_count?: number;
}

interface FundraisingDonation {
  id: string;
  campaign_id: string;
  donor_name: string;
  donor_email: string | null;
  amount: number;
  is_anonymous: number;
  message: string | null;
  donated_at: string;
  school_id: string;
}

interface CreateCampaignPayload {
  title: string;
  description?: string;
  goal_amount: number;
  start_date: string;
  end_date?: string;
  status?: "draft" | "active" | "completed" | "cancelled";
}

interface UpdateCampaignPayload extends Partial<CreateCampaignPayload> {
  id: string;
}

interface CreateDonationPayload {
  campaign_id: string;
  donor_name: string;
  donor_email?: string;
  amount: number;
  is_anonymous?: boolean;
  message?: string;
}

export function useFundraisingCampaigns() {
  return useQuery({
    queryKey: ["fundraising-campaigns"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: FundraisingCampaign[];
      }>("/admin/fundraising/campaigns");
      return data.data ?? [];
    },
  });
}

export function useCampaignDonations(campaignId: string) {
  return useQuery({
    queryKey: ["campaign-donations", campaignId],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: FundraisingDonation[];
      }>(`/admin/fundraising/campaigns/${campaignId}/donations`);
      return data.data ?? [];
    },
    enabled: !!campaignId,
  });
}

export function useCreateCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateCampaignPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/admin/fundraising/campaigns", payload);
      return data.data;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["fundraising-campaigns"] }),
  });
}

export function useUpdateCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateCampaignPayload) => {
      await apiClient.put(`/admin/fundraising/campaigns/${id}`, payload);
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["fundraising-campaigns"] }),
  });
}

export function useDeleteCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/admin/fundraising/campaigns/${id}`);
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["fundraising-campaigns"] }),
  });
}

export function useAddDonation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateDonationPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>(
        `/admin/fundraising/campaigns/${payload.campaign_id}/donations`,
        payload,
      );
      return data.data;
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["fundraising-campaigns"] });
      qc.invalidateQueries({
        queryKey: ["campaign-donations", vars.campaign_id],
      });
    },
  });
}
