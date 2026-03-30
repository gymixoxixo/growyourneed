import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface SubstituteRequest {
  id: string;
  school_id: string;
  teacher_id: string;
  substitute_id: string | null;
  request_date: string;
  class_ids_json: string;
  reason: string | null;
  status: "open" | "filled" | "cancelled";
  notes: string | null;
  created_at: string;
  updated_at: string;
  teacher_name?: string;
  substitute_name?: string;
}

interface AvailableSubstitute {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface CreateSubstituteRequestPayload {
  teacher_id: string;
  class_ids?: string[];
  request_date: string;
  reason?: string;
  notes?: string;
}

export function useSubstituteRequests(filters?: {
  status?: string;
  date?: string;
}) {
  const params = new URLSearchParams();
  if (filters?.status) params.set("status", filters.status);
  if (filters?.date) params.set("date", filters.date);
  return useQuery({
    queryKey: ["substitute-requests", filters],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: SubstituteRequest[];
      }>(`/admin/substitutes?${params.toString()}`);
      return data.data ?? [];
    },
  });
}

export function useAvailableSubstitutes(date: string) {
  return useQuery({
    queryKey: ["available-substitutes", date],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: AvailableSubstitute[];
      }>(`/admin/substitutes/available?date=${date}`);
      return data.data ?? [];
    },
    enabled: !!date,
  });
}

export function useCreateSubstituteRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateSubstituteRequestPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/admin/substitutes", payload);
      return data.data;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["substitute-requests"] }),
  });
}

export function useAssignSubstitute() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      substitute_id,
    }: {
      id: string;
      substitute_id: string;
    }) => {
      await apiClient.patch(`/admin/substitutes/${id}/assign`, {
        substitute_id,
      });
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["substitute-requests"] }),
  });
}

export function useCancelSubstituteRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.patch(`/admin/substitutes/${id}/cancel`, {});
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["substitute-requests"] }),
  });
}
