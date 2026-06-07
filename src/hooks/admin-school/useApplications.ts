import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminApplication,
  AdminApplicationCreatePayload,
  AdminApplicationDeleteResponse,
  AdminApplicationFilters,
  AdminApplicationListResponse,
  AdminApplicationResponse,
  AdminApplicationStatus,
  AdminApplicationStatusUpdatePayload,
  AdminApplicationUpdatePayload,
} from "../../../shared/admin-applications";
import apiClient from "../../lib/api-client";

const APPLICATIONS_QUERY_KEY = ["applications"] as const;

export type Application = AdminApplication;
export type ApplicationStatus = AdminApplicationStatus;
export type CreateApplicationPayload = AdminApplicationCreatePayload;
export type UpdateApplicationPayload = AdminApplicationUpdatePayload;

function applicationFiltersKey(filters?: AdminApplicationFilters) {
  return {
    status: filters?.status ?? null,
    search: filters?.search ?? null,
  };
}

function applicationRequestParams(filters?: AdminApplicationFilters) {
  return {
    status: filters?.status || undefined,
    search: filters?.search || undefined,
  };
}

export function useApplications(filters?: AdminApplicationFilters) {
  return useQuery<AdminApplication[]>({
    queryKey: [...APPLICATIONS_QUERY_KEY, applicationFiltersKey(filters)],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminApplicationListResponse>(
        "/applications",
        { params: applicationRequestParams(filters) },
      );
      return data.data;
    },
  });
}

export function useCreateApplication() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminApplication,
    Error,
    AdminApplicationCreatePayload
  >({
    mutationFn: async (app) => {
      const { data } = await apiClient.post<AdminApplicationResponse>(
        "/applications",
        app,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: APPLICATIONS_QUERY_KEY }),
  });
}

export function useUpdateApplication() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminApplication,
    Error,
    AdminApplicationUpdatePayload
  >({
    mutationFn: async ({ id, ...app }) => {
      const { data } = await apiClient.put<AdminApplicationResponse>(
        `/applications/${id}`,
        app,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: APPLICATIONS_QUERY_KEY }),
  });
}

export function useUpdateApplicationStatus() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminApplication,
    Error,
    AdminApplicationStatusUpdatePayload
  >({
    mutationFn: async ({ id, status }) => {
      const { data } = await apiClient.patch<AdminApplicationResponse>(
        `/applications/${id}/status`,
        { status },
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: APPLICATIONS_QUERY_KEY }),
  });
}

export function useDeleteApplication() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminApplicationDeleteResponse>(
        `/applications/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: APPLICATIONS_QUERY_KEY }),
  });
}
