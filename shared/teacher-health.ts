export interface TeacherHealthRecord {
  id: string;
  student_id: string;
  student_name: string | null;
  grade: string | null;
  allergies: string | null;
  medications: string | null;
  conditions: string | null;
  immunizations_json: string | null;
  emergency_contact: string | null;
  blood_type: string | null;
  last_clinic_visit: string | null;
  notes: string | null;
  school_id: string;
  updated_at: string;
}

export interface TeacherHealthFilters {
  student_id?: string;
}

export interface TeacherHealthResponse {
  status: "success";
  results: number;
  data: TeacherHealthRecord[];
}
