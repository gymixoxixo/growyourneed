export const adminFundraisingCampaignStatuses = [
  "draft",
  "active",
  "completed",
  "cancelled",
] as const;

export type AdminFundraisingCampaignStatus = (typeof adminFundraisingCampaignStatuses)[number];

export const adminFundraisingTitleMaxLength = 160;
export const adminFundraisingDescriptionMaxLength = 1000;
export const adminFundraisingDonorNameMaxLength = 160;
export const adminFundraisingMessageMaxLength = 1000;
export const adminFundraisingMaxAmount = 1_000_000;

export interface AdminFundraisingCampaign {
  id: string;
  title: string;
  description: string | null;
  goal_amount: number;
  raised_amount: number;
  start_date: string;
  end_date: string | null;
  status: AdminFundraisingCampaignStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
  donor_count: number;
}

export interface AdminFundraisingDonation {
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

export interface AdminFundraisingCampaignFilters {
  status?: AdminFundraisingCampaignStatus;
}

export interface AdminFundraisingCampaignCreatePayload {
  title: string;
  description?: string;
  goal_amount: number;
  start_date: string;
  end_date?: string;
  status?: AdminFundraisingCampaignStatus;
}

export type AdminFundraisingCampaignUpdatePayload = Partial<AdminFundraisingCampaignCreatePayload>;

export interface AdminFundraisingDonationCreatePayload {
  campaign_id: string;
  donor_name: string;
  donor_email?: string;
  amount: number;
  is_anonymous?: boolean;
  message?: string;
}

export interface AdminFundraisingDeleteResult {
  id: string;
}

export interface AdminFundraisingSuccessResponse<T> {
  status: "success";
  data: T;
}

export type AdminFundraisingCampaignListResponse = AdminFundraisingSuccessResponse<
  AdminFundraisingCampaign[]
>;
export type AdminFundraisingCampaignResponse =
  AdminFundraisingSuccessResponse<AdminFundraisingCampaign>;
export type AdminFundraisingDonationListResponse = AdminFundraisingSuccessResponse<
  AdminFundraisingDonation[]
>;
export type AdminFundraisingDonationResponse =
  AdminFundraisingSuccessResponse<AdminFundraisingDonation>;
export type AdminFundraisingDeleteResponse =
  AdminFundraisingSuccessResponse<AdminFundraisingDeleteResult>;
