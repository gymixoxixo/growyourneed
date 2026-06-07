export interface AdminInvoiceSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminInvoicePagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminInvoicePaginatedSuccessResponse<T>
  extends AdminInvoiceSuccessResponse<T> {
  pagination: AdminInvoicePagination;
}

export interface AdminInvoiceDeleteResult {
  id: string;
}

export const adminInvoiceTypes = ["sent", "received"] as const;
export type AdminInvoiceType = (typeof adminInvoiceTypes)[number];

export const adminInvoiceStatuses = [
  "paid",
  "pending",
  "overdue",
  "cancelled",
] as const;
export type AdminInvoiceStatus = (typeof adminInvoiceStatuses)[number];

export const adminInvoiceDescriptionMaxLength = 500;
export const adminInvoiceVendorNameMaxLength = 160;
export const adminInvoiceDefaultPage = 1;
export const adminInvoiceDefaultLimit = 25;
export const adminInvoiceMaxLimit = 100;

export interface AdminInvoice {
  id: string;
  invoice_number: string;
  type: AdminInvoiceType;
  student_id: string | null;
  student_name: string | null;
  vendor_name: string | null;
  amount: number;
  status: AdminInvoiceStatus;
  due_date: string;
  description: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminInvoiceFilters {
  type?: AdminInvoiceType;
  status?: AdminInvoiceStatus;
  student_id?: string;
  page?: number;
  limit?: number;
}

export interface AdminInvoiceCreatePayload {
  type?: AdminInvoiceType;
  student_id?: string;
  vendor_name?: string;
  amount: number;
  due_date: string;
  status?: AdminInvoiceStatus;
  description?: string;
}

export interface AdminInvoiceUpdatePayload
  extends Partial<AdminInvoiceCreatePayload> {
  id: string;
}

export type AdminInvoiceListResponse =
  AdminInvoicePaginatedSuccessResponse<AdminInvoice[]>;

export type AdminInvoiceResponse = AdminInvoiceSuccessResponse<AdminInvoice>;

export type AdminInvoiceDeleteResponse =
  AdminInvoiceSuccessResponse<AdminInvoiceDeleteResult>;
