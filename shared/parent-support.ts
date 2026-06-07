import {
  individualSupportPriorities,
  supportTicketStatuses,
  type IndividualSupportPriority,
  type SupportTicketPagination,
  type SupportTicketStatus,
} from "./individual";

export const parentSupportCategories = [
  "general",
  "fees",
  "grades",
  "attendance",
  "technical",
] as const;

export type ParentSupportCategory =
  (typeof parentSupportCategories)[number];

export const parentSupportPriorities = individualSupportPriorities;

export type ParentSupportPriority = IndividualSupportPriority;

export { supportTicketStatuses };

export type { SupportTicketPagination, SupportTicketStatus };

export const parentSupportTicketSubjectMaxLength = 200;
export const parentSupportTicketMessageMaxLength = 5000;

export interface ParentSupportTicket {
  id: string;
  user_id: string;
  subject: string;
  category: ParentSupportCategory;
  priority: ParentSupportPriority;
  message: string;
  status: SupportTicketStatus;
  school_id: string;
  individual_account_id: null;
  created_at: string;
  updated_at: string;
  user_name?: string | null;
  user_email?: string | null;
  user_role?: string | null;
}

export interface ParentSupportTicketListFilters {
  status?: SupportTicketStatus;
  page?: number;
  limit?: number;
}

export interface ParentSupportTicketListResponse {
  status: "success";
  data: ParentSupportTicket[];
  pagination: SupportTicketPagination;
}

export interface ParentSupportTicketResponse {
  status: "success";
  data: ParentSupportTicket;
}

export interface ParentSupportTicketEmptyResponse {
  status: "success";
  data: null;
}

export interface ParentSupportTicketCreatePayload {
  subject: string;
  category: ParentSupportCategory;
  priority: ParentSupportPriority;
  message: string;
}

export interface ParentSupportTicketUpdatePayload {
  id: string;
  subject?: string;
  category?: ParentSupportCategory;
  priority?: ParentSupportPriority;
  message?: string;
  status?: SupportTicketStatus;
}
