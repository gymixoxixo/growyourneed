export interface AdminStudentSupportSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminStudentSupportDeleteResult {
  id: string;
  student_id: string;
}

export type AdminJsonPrimitive = string | number | boolean | null;

export type AdminJsonValue =
  | AdminJsonPrimitive
  | AdminJsonValue[]
  | { [key: string]: AdminJsonValue };

export const adminIepProgramTypes = [
  "IEP",
  "504",
  "ELL",
  "Gifted",
  "RTI",
  "Other",
] as const;

export type AdminIepProgramType = (typeof adminIepProgramTypes)[number];

export const adminIepStatuses = ["active", "completed", "expired"] as const;

export type AdminIepStatus = (typeof adminIepStatuses)[number];

export const adminAtRiskLevels = [
  "low",
  "medium",
  "high",
  "critical",
] as const;

export type AdminAtRiskLevel = (typeof adminAtRiskLevels)[number];

export const adminAtRiskStatuses = [
  "open",
  "resolved",
  "dismissed",
] as const;

export type AdminAtRiskStatus = (typeof adminAtRiskStatuses)[number];

export interface AdminMedicalRecordBase {
  id: string;
  student_id: string;
  school_id: string;
  blood_type: string | null;
  allergies: string | null;
  medications: string | null;
  conditions: string | null;
  immunizations_json: string;
  emergency_contact: string | null;
  insurance_provider: string | null;
  insurance_number: string | null;
  notes: string | null;
  last_clinic_visit: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminMedicalRecord extends AdminMedicalRecordBase {
  student_name: string | null;
  student_number: string;
  grade: string | null;
}

export interface AdminMedicalRecordFilters {
  search?: string;
}

export interface AdminMedicalRecordPayload {
  blood_type?: string;
  allergies?: string;
  medications?: string;
  conditions?: string;
  immunizations_json?: string;
  emergency_contact?: string;
  insurance_provider?: string;
  insurance_number?: string;
  last_clinic_visit?: string;
  notes?: string;
}

export interface AdminMedicalRecordCreatePayload
  extends AdminMedicalRecordPayload {
  student_id: string;
}

export interface AdminMedicalRecordUpdatePayload
  extends AdminMedicalRecordPayload {
  id: string;
}

export type AdminMedicalRecordListResponse =
  AdminStudentSupportSuccessResponse<AdminMedicalRecord[]>;

export type AdminMedicalRecordResponse =
  AdminStudentSupportSuccessResponse<AdminMedicalRecord>;

export type AdminMedicalRecordStudentResponse =
  AdminStudentSupportSuccessResponse<AdminMedicalRecordBase | null>;

export type AdminMedicalRecordDeleteResponse =
  AdminStudentSupportSuccessResponse<AdminStudentSupportDeleteResult>;

export interface AdminIepRecordBase {
  id: string;
  student_id: string;
  school_id: string;
  program_type: AdminIepProgramType;
  start_date: string;
  review_date: string | null;
  case_manager: string | null;
  goals_json: string | null;
  accommodations_json: string | null;
  status: AdminIepStatus;
  compliance_flag: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminIepRecord extends AdminIepRecordBase {
  student_name: string | null;
  student_number: string;
  grade: string | null;
}

export interface AdminIepRecordFilters {
  status?: AdminIepStatus;
  program_type?: AdminIepProgramType;
}

export interface AdminIepRecordCreatePayload {
  student_id: string;
  program_type: AdminIepProgramType;
  start_date: string;
  review_date?: string;
  case_manager?: string;
  goals?: AdminJsonValue[];
  accommodations?: AdminJsonValue[];
  status?: AdminIepStatus;
  notes?: string;
}

export interface AdminIepRecordUpdatePayload
  extends Partial<Omit<AdminIepRecordCreatePayload, "student_id">> {
  id: string;
  compliance_flag?: boolean;
}

export type AdminIepRecordListResponse =
  AdminStudentSupportSuccessResponse<AdminIepRecord[]>;

export type AdminIepRecordResponse =
  AdminStudentSupportSuccessResponse<AdminIepRecord>;

export type AdminIepRecordStudentResponse =
  AdminStudentSupportSuccessResponse<AdminIepRecordBase[]>;

export type AdminIepRecordDeleteResponse =
  AdminStudentSupportSuccessResponse<AdminStudentSupportDeleteResult>;

export interface AdminAtRiskFlagBase {
  id: string;
  student_id: string;
  school_id: string;
  risk_level: AdminAtRiskLevel;
  factors_json: string;
  triggered_at: string;
  resolved_at: string | null;
  status: AdminAtRiskStatus;
  notes: string | null;
}

export interface AdminAtRiskFlag extends AdminAtRiskFlagBase {
  student_name: string | null;
  student_number: string;
  grade: string | null;
}

export interface AdminAtRiskFlagFilters {
  status?: AdminAtRiskStatus;
  risk_level?: AdminAtRiskLevel;
}

export interface AdminAtRiskAttendanceStat {
  status: string;
  count: number;
}

export interface AdminAtRiskStudentContext {
  flags: AdminAtRiskFlagBase[];
  attendance_stats: AdminAtRiskAttendanceStat[];
  grade_average: number | null;
}

export interface AdminAtRiskStats {
  total: number;
  open: number;
  resolved: number;
  dismissed: number;
  by_level: Record<AdminAtRiskLevel, number>;
}

export interface AdminAtRiskFlagCreatePayload {
  student_id: string;
  risk_level: AdminAtRiskLevel;
  factors: string[];
  notes?: string;
}

export interface AdminAtRiskFlagUpdatePayload {
  id: string;
  status?: AdminAtRiskStatus;
  risk_level?: AdminAtRiskLevel;
  notes?: string;
}

export type AdminAtRiskFlagListResponse =
  AdminStudentSupportSuccessResponse<AdminAtRiskFlag[]>;

export type AdminAtRiskFlagResponse =
  AdminStudentSupportSuccessResponse<AdminAtRiskFlag>;

export type AdminAtRiskStatsResponse =
  AdminStudentSupportSuccessResponse<AdminAtRiskStats>;

export type AdminAtRiskStudentContextResponse =
  AdminStudentSupportSuccessResponse<AdminAtRiskStudentContext>;
