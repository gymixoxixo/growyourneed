import type { AdminAnnouncementAudience } from "./admin-announcements";

export type ParentAnnouncementAudience = Extract<
  AdminAnnouncementAudience,
  "all" | "parents"
>;

export type ParentAnnouncementStatus = "published";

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
