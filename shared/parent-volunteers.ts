export const parentVolunteerOpportunityStatuses = [
  "open",
  "full",
  "closed",
  "cancelled",
] as const;

export type ParentVolunteerOpportunityStatus =
  (typeof parentVolunteerOpportunityStatuses)[number];

export const parentVolunteerSignupStatuses = [
  "confirmed",
  "cancelled",
  "waitlisted",
] as const;

export type ParentVolunteerSignupStatus =
  (typeof parentVolunteerSignupStatuses)[number];

export const parentVolunteerSignupNotesMaxLength = 300;

export interface ParentVolunteerOpportunity {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  max_volunteers: number;
  signed_up: number;
  status: ParentVolunteerOpportunityStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
  my_signup_id: string | null;
  my_signup_status: ParentVolunteerSignupStatus | null;
}

export interface ParentVolunteerSignup {
  id: string;
  opportunity_id: string;
  opportunity_title: string | null;
  opportunity_date: string | null;
  parent_id: string;
  notes: string | null;
  status: ParentVolunteerSignupStatus;
  school_id: string;
  created_at: string;
}

export interface ParentVolunteerOpportunitiesResponse {
  status: "success";
  data: ParentVolunteerOpportunity[];
}

export interface ParentVolunteerSignupsResponse {
  status: "success";
  data: ParentVolunteerSignup[];
}

export interface ParentVolunteerSignupResponse {
  status: "success";
  data: ParentVolunteerSignup;
}

export interface ParentVolunteerSignupEmptyResponse {
  status: "success";
  data: null;
}

export interface ParentVolunteerSignupPayload {
  opportunity_id: string;
  notes?: string;
}
