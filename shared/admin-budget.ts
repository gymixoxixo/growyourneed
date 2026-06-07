export interface AdminBudgetSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminBudgetDeleteResult {
  id: string;
}

export const adminBudgetStatuses = ["active", "closed", "frozen"] as const;

export type AdminBudgetStatus = (typeof adminBudgetStatuses)[number];

export const adminBudgetDepartmentMaxLength = 120;
export const adminBudgetCategoryMaxLength = 120;
export const adminBudgetFiscalYearMaxLength = 32;

export interface AdminBudgetRecord {
  id: string;
  department: string;
  category: string | null;
  allocated: number;
  spent: number;
  fiscal_year: string;
  status: AdminBudgetStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminBudgetFilters {
  fiscal_year?: string;
  department?: string;
  status?: AdminBudgetStatus;
}

export interface AdminBudgetCreatePayload {
  department: string;
  category?: string;
  allocated: number;
  spent?: number;
  fiscal_year: string;
  status?: AdminBudgetStatus;
}

export interface AdminBudgetUpdatePayload
  extends Partial<AdminBudgetCreatePayload> {
  id: string;
}

export type AdminBudgetListResponse =
  AdminBudgetSuccessResponse<AdminBudgetRecord[]>;

export type AdminBudgetResponse =
  AdminBudgetSuccessResponse<AdminBudgetRecord>;

export type AdminBudgetDeleteResponse =
  AdminBudgetSuccessResponse<AdminBudgetDeleteResult>;
