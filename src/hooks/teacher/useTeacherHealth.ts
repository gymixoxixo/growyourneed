import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  HEALTH_LIVE_REFETCH_INTERVAL_MS,
  useHealthLiveUpdates,
} from "../health-live";

const TEACHER_HEALTH_QUERY_KEY = ["teacher-health"] as const;
const TEACHER_HEALTH_LIVE_QUERY_KEYS = [TEACHER_HEALTH_QUERY_KEY] as const;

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

export function useTeacherHealth(filters?: { student_id?: string }) {
  useHealthLiveUpdates(TEACHER_HEALTH_LIVE_QUERY_KEYS);

  return useQuery<TeacherHealthRecord[]>({
    queryKey: [...TEACHER_HEALTH_QUERY_KEY, filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.student_id) params.set("student_id", filters.student_id);
      const query = params.toString();
      const { data } = await apiClient.get<{
        status: string;
        data: TeacherHealthRecord[];
      }>(`/teacher/health${query ? `?${query}` : ""}`);
      return data.data ?? [];
    },
    refetchInterval: HEALTH_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
