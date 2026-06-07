import {
  individualSupportPriorities,
  supportTicketStatuses,
  type IndividualSupportPriority,
  type SupportTicketPagination,
  type SupportTicketStatus,
} from "./individual";

export const teacherSupportCategories = [
  "Technical Issue",
  "Feature Request",
  "Grade/Data Error",
  "Access Problem",
  "Training Request",
  "Other",
] as const;

export type TeacherSupportCategory =
  (typeof teacherSupportCategories)[number];

export const teacherSupportPriorities = individualSupportPriorities;

export type TeacherSupportPriority = IndividualSupportPriority;

export { supportTicketStatuses };

export type { SupportTicketPagination, SupportTicketStatus };

export const teacherSupportTicketSubjectMaxLength = 200;
export const teacherSupportTicketMessageMaxLength = 5000;

export interface TeacherSupportTicket {
  id: string;
  user_id: string;
  subject: string;
  category: TeacherSupportCategory;
  priority: TeacherSupportPriority;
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

export interface TeacherSupportTicketListFilters {
  status?: SupportTicketStatus;
  page?: number;
  limit?: number;
}

export interface TeacherSupportTicketListResponse {
  status: "success";
  data: TeacherSupportTicket[];
  pagination: SupportTicketPagination;
}

export interface TeacherSupportTicketResponse {
  status: "success";
  data: TeacherSupportTicket;
}

export interface TeacherSupportTicketEmptyResponse {
  status: "success";
  data: null;
}

export interface TeacherSupportTicketCreatePayload {
  subject: string;
  category: TeacherSupportCategory;
  priority: TeacherSupportPriority;
  message: string;
}

export interface TeacherSupportTicketUpdatePayload {
  id: string;
  subject?: string;
  category?: TeacherSupportCategory;
  priority?: TeacherSupportPriority;
  message?: string;
  status?: SupportTicketStatus;
}
