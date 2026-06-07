export const studentAnnouncementAudiences = ["all", "students"] as const;

export const studentAnnouncementPriorities = [
  "low",
  "normal",
  "high",
  "urgent",
] as const;

export const studentAnnouncementSearchMaxLength = 120;

export type StudentAnnouncementAudience =
  (typeof studentAnnouncementAudiences)[number];

export type StudentAnnouncementPriority =
  (typeof studentAnnouncementPriorities)[number];

export interface StudentAnnouncement {
  id: string;
  title: string;
  content: string;
  author_id: string | null;
  author_name: string | null;
  target_audience: StudentAnnouncementAudience;
  priority: StudentAnnouncementPriority;
  status: "published";
  expires_at: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentAnnouncementListFilters {
  q?: string;
  target_audience?: StudentAnnouncementAudience;
  priority?: StudentAnnouncementPriority;
}

export interface StudentAnnouncementListResponse {
  status: "success";
  data: StudentAnnouncement[];
}
