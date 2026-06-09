export const parentAnnouncementAudiences = ["all", "parents"] as const;

export type ParentAnnouncementAudience = (typeof parentAnnouncementAudiences)[number];

export const parentAnnouncementStatuses = ["published"] as const;

export type ParentAnnouncementStatus = (typeof parentAnnouncementStatuses)[number];

export interface ParentAnnouncement {
  id: string;
  title: string;
  content: string;
  author_id: string | null;
  author_name: string | null;
  target_audience: ParentAnnouncementAudience;
  status: ParentAnnouncementStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface ParentAnnouncementListResponse {
  status: "success";
  data: ParentAnnouncement[];
}
