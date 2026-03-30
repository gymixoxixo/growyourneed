import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface ParentFee {
  id: string;
  invoice_number: string;
  type: string;
  student_id: string | null;
  student_name: string | null;
  vendor_name: string | null;
  amount: number;
  status: string;
  due_date: string | null;
  description: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export function useParentFees() {
  return useQuery<ParentFee[]>({
    queryKey: ["parent-fees"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ParentFee[];
      }>("/parent/fees");
      return data.data ?? [];
    },
    staleTime: 5 * 60 * 1000,
  });
}

