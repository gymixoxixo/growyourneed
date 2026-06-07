export const adminCustomReportQueryTypes = [
  "tabular",
  "chart",
  "kpi",
  "crosstab",
] as const;

export type AdminCustomReportQueryType =
  (typeof adminCustomReportQueryTypes)[number];

export const adminCustomReportQueryTypeLabels = {
  tabular: "Table",
  chart: "Chart",
  kpi: "KPI Card",
  crosstab: "Crosstab",
} as const satisfies Record<AdminCustomReportQueryType, string>;

export const adminCustomReportSortDirections = ["asc", "desc"] as const;

export type AdminCustomReportSortDirection =
  (typeof adminCustomReportSortDirections)[number];

export const adminCustomReportSortDirectionLabels = {
  asc: "Ascending",
  desc: "Descending",
} as const satisfies Record<AdminCustomReportSortDirection, string>;

export const adminCustomReportDatasetKeys = [
  "students",
  "attendance",
  "invoices",
  "grades",
  "users",
  "enrollments",
] as const;

export type AdminCustomReportDataset =
  (typeof adminCustomReportDatasetKeys)[number];

export interface AdminCustomReportColumnDefinition {
  sql: string;
  label: string;
}

export interface AdminCustomReportDatasetDefinition {
  table: string;
  alias: string;
  label: string;
  columns: Record<string, AdminCustomReportColumnDefinition>;
  filterColumns: readonly string[];
  groupByColumns: readonly string[];
}

export const adminCustomReportDatasets = {
  students: {
    table: "students",
    alias: "s",
    label: "Students",
    columns: {
      id: { sql: "s.id", label: "ID" },
      name: { sql: "s.name", label: "Name" },
      email: { sql: "s.email", label: "Email" },
      grade: { sql: "s.grade", label: "Grade" },
      status: { sql: "s.status", label: "Status" },
      date_of_birth: { sql: "s.date_of_birth", label: "Date of Birth" },
      created_at: { sql: "date(s.created_at)", label: "Created At" },
    },
    filterColumns: ["grade", "status"],
    groupByColumns: ["grade", "status", "created_at"],
  },
  attendance: {
    table: "attendance",
    alias: "a",
    label: "Attendance",
    columns: {
      id: { sql: "a.id", label: "ID" },
      student_id: { sql: "a.student_id", label: "Student ID" },
      date: { sql: "a.date", label: "Date" },
      status: { sql: "a.status", label: "Status" },
      subject: { sql: "a.subject", label: "Subject" },
      created_at: { sql: "date(a.created_at)", label: "Created At" },
    },
    filterColumns: ["status", "subject", "date"],
    groupByColumns: ["status", "subject", "date"],
  },
  invoices: {
    table: "invoices",
    alias: "i",
    label: "Invoices",
    columns: {
      id: { sql: "i.id", label: "ID" },
      student_id: { sql: "i.student_id", label: "Student ID" },
      amount: { sql: "i.amount", label: "Amount" },
      status: { sql: "i.status", label: "Status" },
      due_date: { sql: "i.due_date", label: "Due Date" },
      description: { sql: "i.description", label: "Description" },
      created_at: { sql: "date(i.created_at)", label: "Created At" },
    },
    filterColumns: ["status", "due_date"],
    groupByColumns: ["status", "due_date", "created_at"],
  },
  grades: {
    table: "grades",
    alias: "g",
    label: "Grades",
    columns: {
      id: { sql: "g.id", label: "ID" },
      student_id: { sql: "g.student_id", label: "Student ID" },
      subject: { sql: "g.subject", label: "Subject" },
      score: { sql: "g.score", label: "Score" },
      grade: { sql: "g.grade", label: "Grade Letter" },
      created_at: { sql: "date(g.created_at)", label: "Created At" },
    },
    filterColumns: ["subject", "grade"],
    groupByColumns: ["subject", "grade"],
  },
  users: {
    table: "users",
    alias: "u",
    label: "Users",
    columns: {
      id: { sql: "u.id", label: "ID" },
      name: { sql: "u.name", label: "Name" },
      email: { sql: "u.email", label: "Email" },
      role: { sql: "u.role", label: "Role" },
      created_at: { sql: "date(u.created_at)", label: "Created At" },
    },
    filterColumns: ["role"],
    groupByColumns: ["role", "created_at"],
  },
  enrollments: {
    table: "enrollments",
    alias: "e",
    label: "Enrollments",
    columns: {
      id: { sql: "e.id", label: "ID" },
      student_id: { sql: "e.student_id", label: "Student ID" },
      course_id: { sql: "e.course_id", label: "Course ID" },
      enrollment_date: { sql: "e.enrollment_date", label: "Enrollment Date" },
      status: { sql: "e.status", label: "Status" },
      created_at: { sql: "date(e.created_at)", label: "Created At" },
    },
    filterColumns: ["status", "course_id", "enrollment_date"],
    groupByColumns: ["status", "course_id", "enrollment_date", "created_at"],
  },
} as const satisfies Record<
  AdminCustomReportDataset,
  AdminCustomReportDatasetDefinition
>;

export const adminCustomReportNameMaxLength = 120;
export const adminCustomReportDescriptionMaxLength = 500;
export const adminCustomReportMaxColumns = 20;
export const adminCustomReportDefaultLimit = 100;
export const adminCustomReportMaxLimit = 1000;

export interface AdminCustomReportConfig {
  dataset: AdminCustomReportDataset;
  columns: string[];
  filters?: Record<string, string | number>;
  group_by?: string;
  sort_by?: string;
  sort_dir?: AdminCustomReportSortDirection;
  limit?: number;
}

export interface AdminCustomReport {
  id: string;
  name: string;
  description: string | null;
  query_type: AdminCustomReportQueryType;
  config_json: AdminCustomReportConfig;
  author: string | null;
  school_id: string;
  last_run_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminCustomReportCreatePayload {
  name: string;
  description?: string;
  query_type?: AdminCustomReportQueryType;
  config_json: AdminCustomReportConfig;
}

export interface AdminCustomReportUpdatePayload
  extends AdminCustomReportCreatePayload {
  id: string;
}

export interface AdminCustomReportRunOptions {
  id: string;
  limit?: number;
  use_cache?: boolean;
}

export interface AdminCustomReportRunResult {
  rows: Record<string, unknown>[];
  row_count: number;
  from_cache: boolean;
  last_run_at: string;
}

export interface AdminCustomReportDeleteResult {
  id: string;
}

export interface AdminCustomReportSuccessResponse<T> {
  status: "success";
  data: T;
}

export type AdminCustomReportListResponse =
  AdminCustomReportSuccessResponse<AdminCustomReport[]>;
export type AdminCustomReportResponse =
  AdminCustomReportSuccessResponse<AdminCustomReport>;
export type AdminCustomReportRunResponse =
  AdminCustomReportSuccessResponse<AdminCustomReportRunResult>;
export type AdminCustomReportDeleteResponse =
  AdminCustomReportSuccessResponse<AdminCustomReportDeleteResult>;
