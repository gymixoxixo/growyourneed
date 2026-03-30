import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface DifferentiatedVariant {
  id: string;
  assignment_id: string;
  teacher_id: string;
  school_id: string;
  variant_label: string;
  content: string;
  target_group: "advanced" | "standard" | "support" | "esl";
  extra_time_minutes: number;
  created_at: string;
}

interface CreateVariantPayload {
  assignment_id: string;
  variant_label: string;
  content: string;
  target_group: "advanced" | "standard" | "support" | "esl";
  extra_time_minutes?: number;
}

interface UpdateVariantPayload extends Partial<
  Omit<CreateVariantPayload, "assignment_id">
> {
  id: string;
}

export function useDifferentiatedVariants(assignmentId: string) {
  return useQuery({
    queryKey: ["differentiated", assignmentId],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: DifferentiatedVariant[];
      }>(`/teacher/differentiated?assignment_id=${assignmentId}`);
      return data.data ?? [];
    },
    enabled: !!assignmentId,
  });
}

export function useCreateVariant() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateVariantPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/teacher/differentiated", payload);
      return data.data;
    },
    onSuccess: (_data, vars) =>
      qc.invalidateQueries({
        queryKey: ["differentiated", vars.assignment_id],
      }),
  });
}

export function useUpdateVariant() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateVariantPayload) => {
      await apiClient.put(`/teacher/differentiated/${id}`, payload);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["differentiated"] }),
  });
}

export function useDeleteVariant() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/differentiated/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["differentiated"] }),
  });
}
