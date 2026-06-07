export type SchoolDataExportValue = string | number | boolean | null;

export type SchoolDataExportRow = Record<string, SchoolDataExportValue>;

export interface SchoolDataTableDefinition {
  name: string;
  schoolIdColumn: "school_id";
  columns: readonly string[];
}

export const schoolDataExportTables = [
  {
    name: "users",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "email",
      "role",
      "name",
      "phone",
      "avatar_url",
      "school_id",
      "individual_account_id",
      "email_verified",
      "is_super_admin",
      "created_at",
      "updated_at",
      "is_active",
    ],
  },
  {
    name: "students",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "name",
      "email",
      "grade",
      "status",
      "parent_name",
      "parent_email",
      "parent_phone",
      "date_of_birth",
      "address",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "documents",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "title",
      "content",
      "type",
      "status",
      "file_url",
      "uploaded_by",
      "chunk_count",
      "embedded",
      "school_id",
      "individual_account_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "invoices",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "invoice_number",
      "type",
      "student_id",
      "vendor_name",
      "amount",
      "status",
      "due_date",
      "description",
      "school_id",
      "created_at",
      "updated_at",
      "deleted_at",
    ],
  },
  {
    name: "courses",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "name",
      "code",
      "teacher_id",
      "description",
      "credits",
      "status",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "grades",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "student_id",
      "course_id",
      "grade",
      "semester",
      "comments",
      "school_id",
      "created_at",
      "updated_at",
      "score",
      "grade_category_id",
      "weight",
      "publish_status",
      "published_at",
      "finalized_at",
    ],
  },
  {
    name: "attendance",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "student_id",
      "date",
      "status",
      "notes",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "assignments",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "course_id",
      "title",
      "description",
      "due_date",
      "max_score",
      "status",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "classes",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "course_id",
      "room",
      "schedule",
      "capacity",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "inquiries",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "name",
      "email",
      "phone",
      "message",
      "status",
      "notes",
      "school_id",
      "created_at",
      "updated_at",
      "source",
    ],
  },
  {
    name: "applications",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "student_name",
      "parent_name",
      "email",
      "phone",
      "grade_applying_for",
      "status",
      "notes",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "payroll",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "user_id",
      "amount",
      "status",
      "pay_period",
      "pay_date",
      "deductions",
      "net_amount",
      "school_id",
      "created_at",
      "updated_at",
      "deleted_at",
    ],
  },
  {
    name: "leave_requests",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "user_id",
      "type",
      "start_date",
      "end_date",
      "status",
      "reason",
      "approved_by",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "inventory",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "item_name",
      "category",
      "quantity",
      "minimum_quantity",
      "unit",
      "location",
      "status",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "transportation",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "route_name",
      "driver_name",
      "vehicle_number",
      "capacity",
      "status",
      "school_id",
      "created_at",
      "updated_at",
      "driver_phone",
      "stops",
      "current_latitude",
      "current_longitude",
      "location_accuracy_meters",
      "location_source",
      "location_updated_at",
    ],
  },
  {
    name: "facilities",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "name",
      "type",
      "capacity",
      "location",
      "status",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "buildings",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "name",
      "code",
      "address",
      "floors",
      "year_built",
      "area_sqft",
      "building_type",
      "status",
      "contact_name",
      "contact_phone",
      "contact_email",
      "description",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "announcements",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "title",
      "content",
      "target_audience",
      "priority",
      "expires_at",
      "school_id",
      "created_at",
      "updated_at",
      "author_id",
      "status",
    ],
  },
  {
    name: "kpis",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "name",
      "value",
      "target",
      "unit",
      "category",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "milestones",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "objective_id",
      "title",
      "description",
      "due_date",
      "status",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "settings",
    schoolIdColumn: "school_id",
    columns: ["key", "value", "school_id"],
  },
  {
    name: "messages",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "sender_id",
      "receiver_id",
      "subject",
      "content",
      "read",
      "school_id",
      "created_at",
      "updated_at",
      "thread_id",
      "read_at",
      "delivery_status",
    ],
  },
  {
    name: "certificates",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "student_id",
      "title",
      "type",
      "issue_date",
      "expiry_date",
      "status",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "audit_logs",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "user_id",
      "action",
      "entity_type",
      "entity_id",
      "details",
      "ip_address",
      "school_id",
      "individual_account_id",
      "created_at",
    ],
  },
  {
    name: "recruitment",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "job_title",
      "department",
      "status",
      "description",
      "requirements",
      "salary_range",
      "deadline",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "objectives",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "title",
      "description",
      "target_date",
      "status",
      "progress",
      "owner_id",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "badges",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "name",
      "description",
      "icon",
      "criteria",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "budget",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "department",
      "category",
      "allocated",
      "spent",
      "fiscal_year",
      "status",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "schedule",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "course_id",
      "teacher_id",
      "room",
      "day_of_week",
      "start_time",
      "end_time",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "enrollments",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "student_id",
      "course_id",
      "enrollment_date",
      "status",
      "notes",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "invitations",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "email",
      "role",
      "status",
      "sent_at",
      "expires_at",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "custom_reports",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "name",
      "type",
      "author",
      "school_id",
      "created_at",
      "updated_at",
      "description",
      "query_type",
      "config_json",
      "last_run_at",
      "result_cache_json",
    ],
  },
  {
    name: "skills",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "student_id",
      "name",
      "category",
      "level",
      "progress",
      "verified",
      "verified_by",
      "notes",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "wellness_records",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "student_id",
      "category",
      "severity",
      "title",
      "description",
      "recommendations",
      "resolved",
      "resolved_at",
      "counselor_id",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "study_plans",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "student_id",
      "title",
      "description",
      "goals",
      "schedule_json",
      "ai_feedback",
      "status",
      "progress",
      "start_date",
      "end_date",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "collaboration_rooms",
    schoolIdColumn: "school_id",
    columns: [
      "id",
      "name",
      "description",
      "owner_id",
      "status",
      "max_participants",
      "participant_ids",
      "school_id",
      "created_at",
      "updated_at",
    ],
  },
] as const satisfies readonly SchoolDataTableDefinition[];

export type SchoolDataTableName = (typeof schoolDataExportTables)[number]["name"];

export type SchoolDataSnapshotTables = Partial<
  Record<SchoolDataTableName, SchoolDataExportRow[]>
>;

export interface SchoolDataSnapshot {
  schema_version: 1;
  school_id: string;
  generated_at: string;
  table_count: number;
  row_count: number;
  tables: SchoolDataSnapshotTables;
}

export const backupStatuses = [
  "pending",
  "in_progress",
  "completed",
  "failed",
] as const;

export type BackupStatus = (typeof backupStatuses)[number];

export interface BackupRecord {
  id: string;
  name: string;
  type: "full" | "incremental";
  file_path: string;
  size_bytes: number;
  status: BackupStatus;
  school_id: string;
  created_at: string;
}

export interface DbStats {
  engine: string;
  journal_mode: string;
  table_count: number;
  settings_count: number;
  db_size_bytes: number;
  multi_tenant: boolean;
}

export interface IntegrationStatus {
  name: string;
  connected: boolean;
  lastSync: string;
}

export interface DataManagementSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface SchoolDataSettingRow {
  key: string;
  value: string;
  school_id: string;
}

export interface SchoolDataSettingInput {
  key: string;
  value: string;
}

export interface SchoolDataSettingUpsertResult {
  key: string;
  school_id: string;
}

export interface DataManagementDeleteResult {
  id: string;
}

export type SchoolDataSettingsResponse = DataManagementSuccessResponse<
  SchoolDataSettingRow[]
>;
export type SchoolDataSettingUpsertResponse =
  DataManagementSuccessResponse<SchoolDataSettingUpsertResult>;
export type DataManagementDbStatsResponse =
  DataManagementSuccessResponse<DbStats>;
export type BackupListResponse = DataManagementSuccessResponse<BackupRecord[]>;
export type BackupCreateResponse = DataManagementSuccessResponse<BackupRecord>;
export type BackupDeleteResponse =
  DataManagementSuccessResponse<DataManagementDeleteResult>;
export type IntegrationStatusListResponse = DataManagementSuccessResponse<
  IntegrationStatus[]
>;
