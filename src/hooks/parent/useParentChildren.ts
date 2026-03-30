import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface ParentChild {
  id: string;
  name: string;
  email: string;
  grade: string | null;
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

export function useParentChildren() {
  return useQuery<ParentChild[]>({
    queryKey: ["parent-children"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ParentChild[];
      }>("/parent/children");
      return data.data ?? [];
    },
    staleTime: 5 * 60 * 1000,
  });
}

