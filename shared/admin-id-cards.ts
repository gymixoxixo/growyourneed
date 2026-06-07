export const adminIdCardStatuses = [
  "active",
  "expired",
  "revoked",
  "lost",
] as const;

export type AdminIdCardStatus = (typeof adminIdCardStatuses)[number];

export const adminIdCardStatusLabels = {
  active: "Active",
  expired: "Expired",
  revoked: "Revoked",
  lost: "Lost",
} as const satisfies Record<AdminIdCardStatus, string>;

export const adminIdCardClassNameMaxLength = 120;
export const adminIdCardPhotoUrlMaxLength = 500;
export const adminIdCardSearchMaxLength = 200;
export const adminIdCardBatchMaxStudents = 500;

export interface AdminStudentIdCard {
  id: string;
  student_id: string;
  student_name: string;
  class_name: string | null;
  photo_url: string | null;
  card_number: string;
  barcode_data: string | null;
  qr_data: string | null;
  issue_date: string;
  expiry_date: string;
  status: AdminIdCardStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminIdCardFilters {
  status?: AdminIdCardStatus;
  class_name?: string;
  search?: string;
}

export interface AdminIdCardCreatePayload {
  student_id: string;
  class_name?: string;
  photo_url?: string;
  issue_date?: string;
  expiry_date?: string;
  status?: AdminIdCardStatus;
}

export interface AdminIdCardUpdatePayload {
  id: string;
  class_name?: string;
  photo_url?: string;
  issue_date?: string;
  expiry_date?: string;
  status?: AdminIdCardStatus;
}

export interface AdminIdCardBatchGeneratePayload {
  student_ids?: string[];
  issue_date?: string;
  expiry_date?: string;
}

export interface AdminIdCardMutationResult {
  id: string;
}

export interface AdminIdCardSuccessResponse<T> {
  status: "success";
  data: T;
}

export type AdminIdCardListResponse =
  AdminIdCardSuccessResponse<AdminStudentIdCard[]>;

export type AdminIdCardResponse =
  AdminIdCardSuccessResponse<AdminStudentIdCard>;

export type AdminIdCardBatchResponse =
  AdminIdCardSuccessResponse<AdminStudentIdCard[]>;

export type AdminIdCardDeleteResponse =
  AdminIdCardSuccessResponse<AdminIdCardMutationResult>;
