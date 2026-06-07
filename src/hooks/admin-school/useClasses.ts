import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminClassCreatePayload,
  AdminClassDeleteResponse,
  AdminClassListResponse,
  AdminClassRecord,
  AdminClassResponse,
  AdminClassUpdatePayload,
} from "../../../shared/admin-classes";
import apiClient from "../../lib/api-client";

export type ClassRecord = AdminClassRecord;
export type CreateClassPayload = AdminClassCreatePayload;
export type UpdateClassPayload = AdminClassUpdatePayload;

const adminClassKeys = {
  all: ["classes"] as const,
  list: () => [...adminClassKeys.all, "list"] as const,
};

export function useClasses() {
  return useQuery<ClassRecord[]>({
    queryKey: adminClassKeys.list(),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminClassListResponse>("/classes");
      return data.data;
    },
  });
}

export function useCreateClass() {
  const queryClient = useQueryClient();
  return useMutation<ClassRecord, Error, CreateClassPayload>({
    mutationFn: async (classPayload) => {
      const { data } = await apiClient.post<AdminClassResponse>(
        "/classes",
        classPayload,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminClassKeys.all });
    },
  });
}

export function useUpdateClass() {
  const queryClient = useQueryClient();
  return useMutation<ClassRecord, Error, UpdateClassPayload>({
    mutationFn: async ({ id, ...classPayload }) => {
      const { data } = await apiClient.put<AdminClassResponse>(
        `/classes/${id}`,
        classPayload,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminClassKeys.all });
    },
  });
}

export function useDeleteClass() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, Error, string>({
    mutationFn: async (id) => {
      const { data } =
        await apiClient.delete<AdminClassDeleteResponse>(`/classes/${id}`);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminClassKeys.all });
    },
  });
}
