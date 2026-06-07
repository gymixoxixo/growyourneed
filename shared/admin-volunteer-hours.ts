export interface AdminVolunteerHoursSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminVolunteerHoursDeleteResult {
  id: string;
}

export const adminServiceHourUserTypes = [
  "student",
  "parent",
  "staff",
] as const;

export type AdminServiceHourUserType =
  (typeof adminServiceHourUserTypes)[number];

export const adminServiceHourVerifiedFilters = [
  "true",
  "false",
  "1",
  "0",
] as const;

export type AdminServiceHourVerifiedFilter =
  (typeof adminServiceHourVerifiedFilters)[number];

export interface AdminServiceHour {
  id: string;
  user_id: string;
  user_type: AdminServiceHourUserType;
  activity: string;
  hours: number;
  activity_date: string;
  verified: number;
  verified_by: string | null;
  notes: string | null;
  school_id: string;
  created_at: string;
  user_name: string | null;
  verified_by_name: string | null;
}

export interface AdminServiceHourLeaderboardEntry {
  user_id: string;
  user_type: AdminServiceHourUserType;
  user_name: string | null;
  total_hours: number;
  activity_count: number;
}

export interface AdminServiceHourFilters {
  user_type?: AdminServiceHourUserType;
  user_id?: string;
  verified?: boolean;
}

export interface AdminServiceHourCreatePayload {
  user_id: string;
  user_type: AdminServiceHourUserType;
  activity: string;
  hours: number;
  activity_date: string;
  notes?: string;
}

export type AdminServiceHourListResponse =
  AdminVolunteerHoursSuccessResponse<AdminServiceHour[]>;

export type AdminServiceHourResponse =
  AdminVolunteerHoursSuccessResponse<AdminServiceHour>;

export type AdminServiceHourLeaderboardResponse =
  AdminVolunteerHoursSuccessResponse<AdminServiceHourLeaderboardEntry[]>;

export type AdminServiceHourDeleteResponse =
  AdminVolunteerHoursSuccessResponse<AdminVolunteerHoursDeleteResult>;
