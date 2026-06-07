export type AdminInquirySuccessResponse<T> = {
  status: "success";
  data: T;
};

export const adminInquiryStatuses = [
  "pending",
  "responded",
  "converted",
  "closed",
] as const;

export type AdminInquiryStatus = (typeof adminInquiryStatuses)[number];

export const adminInquirySearchMaxLength = 120;

export type AdminInquiry = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  message: string;
  status: AdminInquiryStatus;
  notes: string | null;
  source: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
};

export type AdminInquiryFilters = {
  status?: AdminInquiryStatus;
  search?: string;
};

export type AdminInquiryCreatePayload = {
  name: string;
  email: string;
  phone?: string;
  message: string;
  source?: string;
};

export type AdminInquiryUpdatePayload = AdminInquiryCreatePayload & {
  id: string;
};

export type AdminInquiryStatusUpdatePayload = {
  id: string;
  status: AdminInquiryStatus;
};

export type AdminInquiryDeleteResult = {
  id: string;
};

export type AdminInquiryListResponse =
  AdminInquirySuccessResponse<AdminInquiry[]>;
export type AdminInquiryResponse = AdminInquirySuccessResponse<AdminInquiry>;
export type AdminInquiryDeleteResponse =
  AdminInquirySuccessResponse<AdminInquiryDeleteResult>;
