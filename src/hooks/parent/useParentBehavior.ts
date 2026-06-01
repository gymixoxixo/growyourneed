import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface ParentBehaviorRecord {
  id: string;
  student_id: string;
  student_name: string | null;
  incident_type: string;
  category: string;
  title: string;
  description: string | null;
  action_taken: string | null;
  reported_by: string | null;
  reported_by_name: string | null;
  date: string;
  parent_notified: number;
  status: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface ParentBehaviorSummary {
  total: number;
  recent_concerns: number;
  positive_items: number;
  open_items: number;
}

const EMPTY_SUMMARY: ParentBehaviorSummary = {
  total: 0,
  recent_concerns: 0,
  positive_items: 0,
  open_items: 0,
};

export function useParentBehavior() {
  return useQuery<{
    data: ParentBehaviorRecord[];
    summary: ParentBehaviorSummary;
  }>({
    queryKey: ["parent-behavior"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ParentBehaviorRecord[];
        summary: ParentBehaviorSummary;
      }>("/parent/behavior");
      return {
        data: data.data ?? [],
        summary: data.summary ?? EMPTY_SUMMARY,
      };
    },
    staleTime: 5 * 60 * 1000,
  });
}
