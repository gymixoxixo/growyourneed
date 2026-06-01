import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export interface DifferentiatedVariant {
  id: string;
  assignment_id: string;
  assignment_title: string;
  course_id: string;
  teacher_id: string;
  school_id: string;
  variant_label: string;
  description: string | null;
  student_ids_json: string;
  student_ids: string[];
  student_count: number;
  file_url: string | null;
  created_at: string;
}

interface CreateVariantPayload {
  assignment_id: string;
  variant_label: string;
  description?: string;
  student_ids?: string[];
  file_url?: string;
}

interface UpdateVariantPayload {
  id: string;
  variant_label?: string;
  description?: string | null;
  student_ids?: string[];
  file_url?: string | null;
}

const DIFFERENTIATED_QUERY_KEY = ["differentiated"] as const;
const DIFFERENTIATED_LIVE_EVENTS = [
  "differentiated:created",
  "differentiated:updated",
  "differentiated:deleted",
] as const;

export function useDifferentiatedVariants(assignmentId: string) {
  useSchoolLiveUpdates(DIFFERENTIATED_LIVE_EVENTS, [
    DIFFERENTIATED_QUERY_KEY,
  ]);

  return useQuery<DifferentiatedVariant[]>({
    queryKey: [...DIFFERENTIATED_QUERY_KEY, assignmentId],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: DifferentiatedVariant[];
      }>(`/teacher/differentiated/${encodeURIComponent(assignmentId)}`);
      return data.data ?? [];
    },
    enabled: !!assignmentId,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useCreateVariant() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateVariantPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: DifferentiatedVariant;
      }>("/teacher/differentiated", payload);
      return data.data;
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({
        queryKey: [...DIFFERENTIATED_QUERY_KEY, vars.assignment_id],
      });
      qc.invalidateQueries({ queryKey: DIFFERENTIATED_QUERY_KEY });
    },
  });
}

export function useUpdateVariant() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateVariantPayload) => {
      const { data } = await apiClient.put<{
        status: string;
        data: DifferentiatedVariant;
      }>(`/teacher/differentiated/${id}`, payload);
      return data.data;
    },
    onSuccess: (variant) => {
      qc.invalidateQueries({
        queryKey: [...DIFFERENTIATED_QUERY_KEY, variant.assignment_id],
      });
      qc.invalidateQueries({ queryKey: DIFFERENTIATED_QUERY_KEY });
    },
  });
}

export function useDeleteVariant() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/differentiated/${id}`);
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: DIFFERENTIATED_QUERY_KEY }),
  });
}
