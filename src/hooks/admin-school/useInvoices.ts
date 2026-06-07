import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminInvoice,
  AdminInvoiceCreatePayload,
  AdminInvoiceDeleteResponse,
  AdminInvoiceFilters,
  AdminInvoiceListResponse,
  AdminInvoiceResponse,
  AdminInvoiceStatus,
  AdminInvoiceType,
  AdminInvoiceUpdatePayload,
} from "../../../shared/admin-invoices";
import apiClient from "../../lib/api-client";

const INVOICES_QUERY_KEY = ["invoices"] as const;

export type Invoice = AdminInvoice;
export type InvoiceFilters = AdminInvoiceFilters;
export type InvoiceType = AdminInvoiceType;
export type InvoiceStatus = AdminInvoiceStatus;
export type CreateInvoicePayload = AdminInvoiceCreatePayload;
export type UpdateInvoicePayload = AdminInvoiceUpdatePayload;

function invoiceQueryKey(filters?: AdminInvoiceFilters) {
  return [
    ...INVOICES_QUERY_KEY,
    {
      type: filters?.type ?? "",
      status: filters?.status ?? "",
      student_id: filters?.student_id ?? "",
      page: filters?.page ?? 1,
      limit: filters?.limit ?? 25,
    },
  ] as const;
}

function invoiceRequestParams(filters?: AdminInvoiceFilters) {
  return {
    type: filters?.type || undefined,
    status: filters?.status || undefined,
    student_id: filters?.student_id || undefined,
    page: filters?.page,
    limit: filters?.limit,
  };
}

export function useInvoices(filters?: AdminInvoiceFilters) {
  return useQuery<AdminInvoice[]>({
    queryKey: invoiceQueryKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminInvoiceListResponse>(
        "/invoices",
        { params: invoiceRequestParams(filters) },
      );
      return data.data;
    },
  });
}

export function useCreateInvoice() {
  const queryClient = useQueryClient();
  return useMutation<AdminInvoice, Error, AdminInvoiceCreatePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminInvoiceResponse>(
        "/invoices",
        payload,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: INVOICES_QUERY_KEY }),
  });
}

export function useUpdateInvoice() {
  const queryClient = useQueryClient();
  return useMutation<AdminInvoice, Error, AdminInvoiceUpdatePayload>({
    mutationFn: async ({ id, ...invoice }) => {
      const { data } = await apiClient.put<AdminInvoiceResponse>(
        `/invoices/${id}`,
        invoice,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: INVOICES_QUERY_KEY }),
  });
}

export function useDeleteInvoice() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminInvoiceDeleteResponse>(
        `/invoices/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: INVOICES_QUERY_KEY }),
  });
}
