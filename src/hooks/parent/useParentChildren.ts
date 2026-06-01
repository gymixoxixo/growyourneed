import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export interface ParentChild {
  id: string;
  name: string;
  email: string;
  grade: string | null;
  class_name: string | null;
  photo_url: string | null;
  card_number: string | null;
  academic_year: string | null;
  status: string;
  date_of_birth: string | null;
  address: string | null;
  parent_name: string | null;
  parent_email: string | null;
  parent_phone: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const PARENT_CHILDREN_QUERY_KEY = ["parent-children"] as const;
const PARENT_CHILDREN_LIVE_EVENTS = [
  "student:created",
  "student:updated",
  "student:deleted",
  "student-id-card:created",
  "student-id-card:updated",
  "student-id-card:deleted",
  "academic-year:created",
  "academic-year:updated",
  "academic-year:deleted",
  "academic-year:rollover",
] as const;
const PARENT_CHILDREN_LIVE_QUERY_KEYS = [PARENT_CHILDREN_QUERY_KEY] as const;

export function useParentChildren() {
  useSchoolLiveUpdates(
    PARENT_CHILDREN_LIVE_EVENTS,
    PARENT_CHILDREN_LIVE_QUERY_KEYS,
  );

  return useQuery<ParentChild[]>({
    queryKey: PARENT_CHILDREN_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ParentChild[];
      }>("/parent/children");
      return data.data ?? [];
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

