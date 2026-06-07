export const parentPermissionFormStatuses = [
  "active",
  "closed",
  "archived",
] as const;

export type ParentPermissionFormStatus =
  (typeof parentPermissionFormStatuses)[number];

export const parentPermissionResponseValues = [
  "approved",
  "declined",
] as const;

export type ParentPermissionResponseValue =
  (typeof parentPermissionResponseValues)[number];

export const parentPermissionSignatureMaxLength = 100;
export const parentPermissionSignatureMinLength = 2;
export const parentPermissionNotesMaxLength = 500;

export interface ParentPermissionForm {
  id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  target_grade: string | null;
  status: ParentPermissionFormStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
  my_response: ParentPermissionResponseValue | null;
  my_signature: string | null;
  my_response_id: string | null;
}

export interface ParentPermissionFormResponse {
  id: string;
  form_id: string;
  form_title: string | null;
  parent_id: string;
  student_id: string;
  student_name: string | null;
  response: ParentPermissionResponseValue;
  signature_name: string;
  notes: string | null;
  school_id: string;
  created_at: string;
}

export interface ParentPermissionFormsResponse {
  status: "success";
  data: ParentPermissionForm[];
}

export interface ParentPermissionFormResponsesResponse {
  status: "success";
  data: ParentPermissionFormResponse[];
}

export interface ParentPermissionFormRespondResponse {
  status: "success";
  data: ParentPermissionFormResponse;
}

export interface ParentPermissionFormRespondPayload {
  form_id: string;
  student_id: string;
  response: ParentPermissionResponseValue;
  signature_name: string;
  notes?: string;
}
