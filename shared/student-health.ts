import type { ImmunizationEntrySummary } from "./immunizations";

export type StudentImmunizationEntry = ImmunizationEntrySummary;

export interface StudentHealthRecord {
  id: string;
  student_id: string;
  student_name: string | null;
  allergies: string | null;
  medications: string | null;
  conditions: string | null;
  immunizations_json: string | null;
  immunizations: StudentImmunizationEntry[];
  has_immunization_record: boolean;
  emergency_contact: string | null;
  insurance_provider: string | null;
  insurance_number: string | null;
  blood_type: string | null;
  last_clinic_visit: string | null;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentHealthResponse {
  status: "success";
  data: StudentHealthRecord | null;
}
