export const adminCustomFormTypes = [
  "survey",
  "feedback",
  "rsvp",
  "registration",
  "other",
] as const;

export type AdminCustomFormType = (typeof adminCustomFormTypes)[number];

export const adminCustomFormTypeLabels = {
  survey: "Survey",
  feedback: "Feedback",
  rsvp: "RSVP",
  registration: "Registration",
  other: "Other",
} as const satisfies Record<AdminCustomFormType, string>;

export const adminCustomFormAudiences = [
  "all",
  "students",
  "teachers",
  "parents",
  "staff",
] as const;

export type AdminCustomFormAudience =
  (typeof adminCustomFormAudiences)[number];

export const adminCustomFormAudienceLabels = {
  all: "All",
  students: "Students",
  teachers: "Teachers",
  parents: "Parents",
  staff: "Staff",
} as const satisfies Record<AdminCustomFormAudience, string>;

export const adminCustomFormFieldTypes = [
  "text",
  "textarea",
  "number",
  "email",
  "phone",
  "date",
  "select",
  "radio",
  "checkbox",
  "file",
  "rating",
] as const;

export type AdminCustomFormFieldType =
  (typeof adminCustomFormFieldTypes)[number];

export const adminCustomFormFieldTypeLabels = {
  text: "Short Text",
  textarea: "Long Text",
  number: "Number",
  email: "Email",
  phone: "Phone",
  date: "Date",
  select: "Dropdown",
  radio: "Multiple Choice",
  checkbox: "Checkbox",
  file: "File Upload",
  rating: "Rating",
} as const satisfies Record<AdminCustomFormFieldType, string>;

export const adminCustomFormTitleMaxLength = 160;
export const adminCustomFormDescriptionMaxLength = 1000;
export const adminCustomFormFieldLabelMaxLength = 200;
export const adminCustomFormFieldPlaceholderMaxLength = 200;
export const adminCustomFormFieldHelpTextMaxLength = 500;
export const adminCustomFormOptionMaxLength = 160;
export const adminCustomFormMaxFields = 100;
export const adminCustomFormMaxOptions = 200;

export type AdminCustomFormJsonPrimitive = string | number | boolean | null;
export type AdminCustomFormJsonValue =
  | AdminCustomFormJsonPrimitive
  | AdminCustomFormJsonValue[]
  | { [key: string]: AdminCustomFormJsonValue };

export interface AdminCustomFormOptionObject {
  label: string;
  value: AdminCustomFormJsonPrimitive;
}

export type AdminCustomFormOption =
  | string
  | AdminCustomFormOptionObject;

export interface AdminCustomFormField {
  id?: string;
  name?: string;
  label: string;
  type: AdminCustomFormFieldType;
  required?: boolean;
  placeholder?: string;
  help_text?: string;
  options?: AdminCustomFormOption[];
  validation?: Record<string, AdminCustomFormJsonValue>;
  metadata?: Record<string, AdminCustomFormJsonValue>;
}

export type AdminCustomFormAnswerValue =
  | AdminCustomFormJsonPrimitive
  | AdminCustomFormJsonPrimitive[];

export type AdminCustomFormAnswers = Record<string, AdminCustomFormAnswerValue>;

export interface AdminCustomForm {
  id: string;
  title: string;
  description: string | null;
  form_type: AdminCustomFormType;
  fields: AdminCustomFormField[];
  target_audience: AdminCustomFormAudience;
  is_active: 0 | 1;
  response_count: number;
  starts_at: string | null;
  ends_at: string | null;
  created_by: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminCustomFormResponseRecord {
  id: string;
  form_id: string;
  respondent_id: string | null;
  respondent_name: string | null;
  respondent_email: string | null;
  answers: AdminCustomFormAnswers;
  submitted_at: string;
  school_id: string;
}

export interface AdminCustomFormDetail extends AdminCustomForm {
  responses: AdminCustomFormResponseRecord[];
}

export interface AdminCustomFormFilters {
  form_type?: AdminCustomFormType;
  is_active?: boolean;
}

export interface AdminCustomFormCreatePayload {
  title: string;
  description?: string;
  form_type?: AdminCustomFormType;
  fields: AdminCustomFormField[];
  target_audience?: AdminCustomFormAudience;
  is_active?: boolean | 0 | 1;
  starts_at?: string;
  ends_at?: string;
}

export interface AdminCustomFormUpdatePayload
  extends Partial<AdminCustomFormCreatePayload> {
  id: string;
}

export interface AdminCustomFormSubmitPayload {
  formId: string;
  respondent_name?: string;
  respondent_email?: string;
  answers: AdminCustomFormAnswers;
}

export interface AdminCustomFormMutationResult {
  id: string;
}

export interface AdminCustomFormSuccessResponse<T> {
  status: "success";
  data: T;
}

export type AdminCustomFormListResponse =
  AdminCustomFormSuccessResponse<AdminCustomForm[]>;
export type AdminCustomFormResponse =
  AdminCustomFormSuccessResponse<AdminCustomForm>;
export type AdminCustomFormDetailResponse =
  AdminCustomFormSuccessResponse<AdminCustomFormDetail>;
export type AdminCustomFormDeleteResponse =
  AdminCustomFormSuccessResponse<AdminCustomFormMutationResult>;
export type AdminCustomFormSubmitResponse =
  AdminCustomFormSuccessResponse<AdminCustomFormMutationResult>;
