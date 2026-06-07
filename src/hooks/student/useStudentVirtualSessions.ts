import { useQuery } from "@tanstack/react-query";
import type {
  StudentVirtualSession,
  StudentVirtualSessionListResponse,
} from "../../../shared/student-virtual-sessions";
import apiClient from "../../lib/api-client";

export type {
  StudentVirtualSession,
  StudentVirtualSessionListResponse,
  StudentVirtualSessionStatus,
} from "../../../shared/student-virtual-sessions";

export const STUDENT_VIRTUAL_SESSIONS_QUERY_KEY = [
  "student-virtual-sessions",
] as const;

export function useVirtualSessions() {
  return useQuery<StudentVirtualSession[]>({
    queryKey: [...STUDENT_VIRTUAL_SESSIONS_QUERY_KEY, "active"],
    queryFn: async () => {
      const { data } = await apiClient.get<StudentVirtualSessionListResponse>(
        "/student/virtual-sessions",
      );
      return data.data;
    },
  });
}

export function useAllVirtualSessions() {
  return useQuery<StudentVirtualSession[]>({
    queryKey: [...STUDENT_VIRTUAL_SESSIONS_QUERY_KEY, "all"],
    queryFn: async () => {
      const { data } = await apiClient.get<StudentVirtualSessionListResponse>(
        "/student/virtual-sessions/all",
      );
      return data.data;
    },
  });
}
