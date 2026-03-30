import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type {
  Application,
  ApplicationStatus,
  CreateApplicationPayload,
  UpdateApplicationPayload,
} from "../../types";

export function useApplications() {
  return useQuery<Application[]>({
    queryKey: ["applications"],
    queryFn: async () => {
      const { data } = await apiClient.get("/applications");
      return data.data;
    },
  });
}

export function useCreateApplication() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (app: CreateApplicationPayload) => {
      const { data } = await apiClient.post("/applications", app);
      return data.data as Application;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["applications"] }),
  });
}

export function useUpdateApplication() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...app }: UpdateApplicationPayload) => {
      const { data } = await apiClient.put(`/applications/${id}`, app);
      return data.data as Application;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["applications"] }),
  });
}

export function useUpdateApplicationStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string;
      status: ApplicationStatus;
    }) => {
      const { data } = await apiClient.patch(`/applications/${id}/status`, {
        status,
      });
      return data.data as Application;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["applications"] }),
  });
}

export function useDeleteApplication() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/applications/${id}`);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["applications"] }),
  });
}
