import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface ParentAnnouncement {
  id: string;
  title: string;
  content: string;
  author_id: string | null;
  author_name: string | null;
  target_audience: string;
  status: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export function useParentAnnouncements() {
  return useQuery<ParentAnnouncement[]>({
    queryKey: ["parent-announcements"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ParentAnnouncement[];
      }>("/parent/announcements");
      return data.data ?? [];
    },
    staleTime: 5 * 60 * 1000,
  });
}

