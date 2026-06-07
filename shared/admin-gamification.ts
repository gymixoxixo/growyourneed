import type { AdminBadge } from "./admin-credentials";
import type { AdminSkill } from "./admin-student-growth";

export interface AdminGamificationSuccessResponse<T> {
  status: "success";
  data: T;
}

export type AdminGamificationBadgeSummary = AdminBadge;
export type AdminGamificationSkillSummary = AdminSkill;

export interface AdminGamificationSummary {
  totalBadges: number;
  totalSkills: number;
  completedObjectives: number;
  overallProgress: number;
  recentBadges: AdminGamificationBadgeSummary[];
  topSkills: AdminGamificationSkillSummary[];
  streakDays: number;
}

export type AdminGamificationSummaryResponse =
  AdminGamificationSuccessResponse<AdminGamificationSummary>;
