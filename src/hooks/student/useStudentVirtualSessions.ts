import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface VirtualSession {
  id: string;
  course_id: string;
  course_name: string | null;
  teacher_id: string;
  teacher_name: string | null;
  title: string;
  session_url: string | null;
  scheduled_at: string;
  duration_minutes: number;
  status: "upcoming" | "live" | "ended" | "cancelled";
  school_id: string;
  created_at: string;
  updated_at: string;
}

export function useVirtualSessions() {
  return useQuery<VirtualSession[]>({
    queryKey: ["student-virtual-sessions"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: VirtualSession[];
      }>("/student/virtual-sessions");
      return data.data ?? [];
    },
  });
}

export function useAllVirtualSessions() {
  return useQuery<VirtualSession[]>({
    queryKey: ["student-virtual-sessions-all"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: VirtualSession[];
      }>("/student/virtual-sessions/all");
      return data.data ?? [];
    },
  });
}
