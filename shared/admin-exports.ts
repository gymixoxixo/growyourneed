export const adminExportTypes = [
  "students",
  "users",
  "invoices",
  "attendance",
  "grades",
  "courses",
  "payroll",
  "all",
] as const;

export type AdminExportType = (typeof adminExportTypes)[number];

export const adminImportTypes = ["students", "users"] as const;

export type AdminImportType = (typeof adminImportTypes)[number];

export interface AdminExportHistoryItem {
  id: string;
  user_id: string | null;
  action: "EXPORT";
  entity_type: string | null;
  entity_id: string | null;
  details: string | null;
  school_id: string;
  created_at: string;
}

export interface AdminExportDownloadRequest {
  type: AdminExportType;
}

export interface AdminExportDownloadResult {
  filename: string;
}

export interface AdminImportTemporaryCredential {
  email: string;
  temporary_password: string;
}

export interface AdminCsvImportResult {
  imported: number;
  skipped: number;
  errors: string[];
  temporary_credentials: AdminImportTemporaryCredential[];
}

export interface AdminCsvImportResponse {
  status: "success";
  data: AdminCsvImportResult;
}
