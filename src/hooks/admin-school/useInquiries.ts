import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminInquiry,
  AdminInquiryCreatePayload,
  AdminInquiryDeleteResponse,
  AdminInquiryFilters,
  AdminInquiryListResponse,
  AdminInquiryResponse,
  AdminInquiryStatus,
  AdminInquiryStatusUpdatePayload,
  AdminInquiryUpdatePayload,
} from "../../../shared/admin-inquiries";
import apiClient from "../../lib/api-client";

const INQUIRIES_QUERY_KEY = ["inquiries"] as const;

export type Inquiry = AdminInquiry;
export type InquiryStatus = AdminInquiryStatus;
export type CreateInquiryPayload = AdminInquiryCreatePayload;
export type UpdateInquiryPayload = AdminInquiryUpdatePayload;

function inquiryFiltersKey(filters?: AdminInquiryFilters) {
  return {
    status: filters?.status ?? null,
    search: filters?.search ?? null,
  };
}

function inquiryRequestParams(filters?: AdminInquiryFilters) {
  return {
    status: filters?.status || undefined,
    search: filters?.search || undefined,
  };
}

export function useInquiries(filters?: AdminInquiryFilters) {
  return useQuery<AdminInquiry[]>({
    queryKey: [...INQUIRIES_QUERY_KEY, inquiryFiltersKey(filters)],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminInquiryListResponse>(
        "/inquiries",
        { params: inquiryRequestParams(filters) },
      );
      return data.data;
    },
  });
}

export function useCreateInquiry() {
  const queryClient = useQueryClient();
  return useMutation<AdminInquiry, Error, AdminInquiryCreatePayload>({
    mutationFn: async (inquiry) => {
      const { data } = await apiClient.post<AdminInquiryResponse>(
        "/inquiries",
        inquiry,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: INQUIRIES_QUERY_KEY }),
  });
}

export function useUpdateInquiry() {
  const queryClient = useQueryClient();
  return useMutation<AdminInquiry, Error, AdminInquiryUpdatePayload>({
    mutationFn: async ({ id, ...inquiry }) => {
      const { data } = await apiClient.put<AdminInquiryResponse>(
        `/inquiries/${id}`,
        inquiry,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: INQUIRIES_QUERY_KEY }),
  });
}

export function useUpdateInquiryStatus() {
  const queryClient = useQueryClient();
  return useMutation<AdminInquiry, Error, AdminInquiryStatusUpdatePayload>({
    mutationFn: async ({ id, status }) => {
      const { data } = await apiClient.patch<AdminInquiryResponse>(
        `/inquiries/${id}/status`,
        { status },
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: INQUIRIES_QUERY_KEY }),
  });
}

export function useDeleteInquiry() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminInquiryDeleteResponse>(
        `/inquiries/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: INQUIRIES_QUERY_KEY }),
  });
}
