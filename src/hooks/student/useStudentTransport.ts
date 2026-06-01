import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { TransportationAssignment } from "../../types";
import {
  TRANSPORT_LIVE_REFETCH_INTERVAL_MS,
  useTransportLiveUpdates,
} from "../transport-live";

const STUDENT_TRANSPORT_QUERY_KEY = ["student-transport"] as const;
const STUDENT_TRANSPORT_LIVE_QUERY_KEYS = [STUDENT_TRANSPORT_QUERY_KEY] as const;

export function useStudentTransport() {
  useTransportLiveUpdates(STUDENT_TRANSPORT_LIVE_QUERY_KEYS);

  return useQuery<TransportationAssignment | null>({
    queryKey: STUDENT_TRANSPORT_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: TransportationAssignment | null;
      }>("/student/transport");
      return data.data ?? null;
    },
    refetchInterval: TRANSPORT_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
