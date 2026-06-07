import type { AdminCertificateStatus } from "./admin-credentials";

export interface ParentCertificate {
  id: string;
  student_id: string;
  student_name: string | null;
  title: string;
  type: string;
  issue_date: string;
  expiry_date: string | null;
  status: AdminCertificateStatus;
  school_id: string;
  created_at: string;
}

export interface ParentBadgeAward {
  id: string;
  badge_id: string;
  student_id: string;
  student_name: string | null;
  badge_name: string;
  note: string | null;
  school_id: string;
  created_at: string;
}

export interface ParentAchievements {
  certificates: ParentCertificate[];
  badges: ParentBadgeAward[];
}

export const EMPTY_PARENT_ACHIEVEMENTS: ParentAchievements = {
  certificates: [],
  badges: [],
};

export interface ParentAchievementsResponse {
  status: "success";
  data: ParentAchievements;
}
