import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface StudentAnnouncement {
  id: string;
  title: string;
  content: string;
  author_name: string | null;
  target_audience: string;
  status: string;
  school_id: string;
  created_at: string;
}

export function useStudentAnnouncements() {
  return useQuery<StudentAnnouncement[]>({
    queryKey: ["student-announcements"],
    queryFn: async () => {
      const { data } = await apiClient.get("/student/announcements");
      return (data.data ?? []) as StudentAnnouncement[];
    },
    staleTime: 5 * 60 * 1000,
  });
}
