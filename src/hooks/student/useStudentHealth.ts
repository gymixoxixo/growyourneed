import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  HEALTH_LIVE_REFETCH_INTERVAL_MS,
  useHealthLiveUpdates,
} from "../health-live";

const STUDENT_HEALTH_QUERY_KEY = ["student-health"] as const;
const STUDENT_HEALTH_LIVE_QUERY_KEYS = [STUDENT_HEALTH_QUERY_KEY] as const;

export interface StudentHealthRecord {
  id: string;
  student_id: string;
  student_name: string | null;
  allergies: string | null;
  medications: string | null;
  conditions: string | null;
  immunizations_json: string | null;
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

export function useStudentHealth() {
  useHealthLiveUpdates(STUDENT_HEALTH_LIVE_QUERY_KEYS);

  return useQuery<StudentHealthRecord | null>({
    queryKey: STUDENT_HEALTH_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: StudentHealthRecord | null;
      }>("/student/health");
      return data.data ?? null;
    },
    refetchInterval: HEALTH_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
