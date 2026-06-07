export type AdminAnnouncementSuccessResponse<T> = {
  status: "success";
  data: T;
};

export const adminAnnouncementAudiences = [
  "all",
  "teachers",
  "parents",
  "students",
  "staff",
] as const;

export type AdminAnnouncementAudience =
  (typeof adminAnnouncementAudiences)[number];

export const adminAnnouncementPriorities = [
  "low",
  "normal",
  "high",
  "urgent",
] as const;

export type AdminAnnouncementPriority =
  (typeof adminAnnouncementPriorities)[number];

export const adminAnnouncementStatuses = [
  "draft",
  "published",
  "archived",
] as const;

export type AdminAnnouncementStatus =
  (typeof adminAnnouncementStatuses)[number];

export type AdminAnnouncement = {
  id: string;
  title: string;
  content: string;
  author_id: string | null;
  target_audience: AdminAnnouncementAudience | null;
  priority: AdminAnnouncementPriority;
  status: AdminAnnouncementStatus;
  expires_at: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
};

export type AdminAnnouncementFilters = {
  target_audience?: AdminAnnouncementAudience;
  priority?: AdminAnnouncementPriority;
};

export type AdminAnnouncementCreatePayload = {
  title: string;
  content: string;
  target_audience?: AdminAnnouncementAudience;
  priority?: AdminAnnouncementPriority;
  status?: AdminAnnouncementStatus;
  expires_at?: string;
};

export type AdminAnnouncementUpdatePayload =
  Partial<AdminAnnouncementCreatePayload> & {
    id: string;
  };

export type AdminAnnouncementDeleteResult = {
  id: string;
};

export type AdminAnnouncementListResponse =
  AdminAnnouncementSuccessResponse<AdminAnnouncement[]>;
export type AdminAnnouncementResponse =
  AdminAnnouncementSuccessResponse<AdminAnnouncement>;
export type AdminAnnouncementDeleteResponse =
  AdminAnnouncementSuccessResponse<AdminAnnouncementDeleteResult>;
