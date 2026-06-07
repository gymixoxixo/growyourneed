export const adminDashboardStudentTrends = [
  "Growing",
  "Steady",
  "Declining",
] as const;

export type AdminDashboardStudentTrend =
  (typeof adminDashboardStudentTrends)[number];

export interface AdminDashboardRecentActivity {
  id: string;
  user_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: string | null;
  school_id: string;
  created_at: string;
  user_name: string | null;
}

export interface AdminDashboardOverview {
  active_users: number;
  total_students: number;
  total_courses: number;
  revenue: number;
  pending_revenue: number;
  system_status: string;
  recent_activity: AdminDashboardRecentActivity[];
  user_growth: number;
  revenue_growth: number;
  student_trend: AdminDashboardStudentTrend;
}

export interface AdminDashboardSuccessResponse<T> {
  status: "success";
  data: T;
}

export type AdminDashboardOverviewResponse =
  AdminDashboardSuccessResponse<AdminDashboardOverview>;
