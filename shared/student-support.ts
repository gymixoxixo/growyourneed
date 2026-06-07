import {
  individualSupportPriorities,
  supportTicketStatuses,
  type IndividualSupportPriority,
  type SupportTicketPagination,
  type SupportTicketStatus,
} from "./individual";

export const studentSupportCategories = [
  "general",
  "grades",
  "attendance",
  "technical",
  "assignments",
  "fees",
  "other",
] as const;

export type StudentSupportCategory =
  (typeof studentSupportCategories)[number];

export const studentSupportPriorities = individualSupportPriorities;

export type StudentSupportPriority = IndividualSupportPriority;

export { supportTicketStatuses };

export type { SupportTicketPagination, SupportTicketStatus };

export const studentSupportTicketSubjectMaxLength = 200;
export const studentSupportTicketMessageMaxLength = 5000;

export interface StudentSupportTicket {
  id: string;
  user_id: string;
  subject: string;
  category: StudentSupportCategory;
  priority: StudentSupportPriority;
  message: string;
  status: SupportTicketStatus;
  school_id: string;
  individual_account_id: null;
  created_at: string;
  updated_at: string;
}

export interface StudentSupportTicketListFilters {
  status?: SupportTicketStatus;
  page?: number;
  limit?: number;
}

export interface StudentSupportTicketListResponse {
  status: "success";
  data: StudentSupportTicket[];
  pagination: SupportTicketPagination;
}

export interface StudentSupportTicketResponse {
  status: "success";
  data: StudentSupportTicket;
}

export interface StudentSupportTicketEmptyResponse {
  status: "success";
  data: null;
}

export interface StudentSupportTicketCreatePayload {
  subject: string;
  category: StudentSupportCategory;
  priority: StudentSupportPriority;
  message: string;
}

export interface StudentSupportTicketUpdatePayload {
  id: string;
  subject?: string;
  category?: StudentSupportCategory;
  priority?: StudentSupportPriority;
  message?: string;
  status?: SupportTicketStatus;
}
