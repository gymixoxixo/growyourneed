import { useQuery } from "@tanstack/react-query";
import type {
  StudentTransportAssignment,
  StudentTransportResponse,
} from "../../../shared/student-transport";
import apiClient from "../../lib/api-client";
import {
  TRANSPORT_LIVE_REFETCH_INTERVAL_MS,
  useTransportLiveUpdates,
} from "../transport-live";

export type { StudentTransportAssignment, StudentTransportResponse };

export const STUDENT_TRANSPORT_QUERY_KEY = ["student-transport"] as const;
const STUDENT_TRANSPORT_LIVE_QUERY_KEYS = [STUDENT_TRANSPORT_QUERY_KEY] as const;

export function useStudentTransport() {
  useTransportLiveUpdates(STUDENT_TRANSPORT_LIVE_QUERY_KEYS);

  return useQuery<StudentTransportAssignment | null>({
    queryKey: STUDENT_TRANSPORT_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<StudentTransportResponse>("/student/transport");
      return data.data;
    },
    refetchInterval: TRANSPORT_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
