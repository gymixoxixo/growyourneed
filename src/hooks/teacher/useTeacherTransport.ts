import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { TransportationAssignment } from "../../types";
import {
  TRANSPORT_LIVE_REFETCH_INTERVAL_MS,
  useTransportLiveUpdates,
} from "../transport-live";

const TEACHER_TRANSPORT_QUERY_KEY = ["teacher-transport"] as const;
const TEACHER_TRANSPORT_LIVE_QUERY_KEYS = [TEACHER_TRANSPORT_QUERY_KEY] as const;

export function useTeacherTransport(filters?: { student_id?: string }) {
  useTransportLiveUpdates(TEACHER_TRANSPORT_LIVE_QUERY_KEYS);

  return useQuery<TransportationAssignment[]>({
    queryKey: [...TEACHER_TRANSPORT_QUERY_KEY, filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.student_id) params.set("student_id", filters.student_id);
      const query = params.toString();
      const { data } = await apiClient.get<{
        status: string;
        data: TransportationAssignment[];
      }>(`/teacher/transport${query ? `?${query}` : ""}`);
      return data.data ?? [];
    },
    refetchInterval: TRANSPORT_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
