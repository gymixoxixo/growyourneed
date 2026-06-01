import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { PaginationMeta } from "../../types";
import type {
  IndividualFinanceInvoice,
  IndividualFinanceInvoiceDetail,
  IndividualFinanceInvoiceInput,
  IndividualFinanceInvoiceListParams,
  IndividualFinanceInvoiceListSummary,
  IndividualFinanceInvoicePatch,
  IndividualFinanceLineItem,
  IndividualFinanceLineItemInput,
  IndividualFinancePaymentEntryType,
  IndividualFinanceRecordPaymentResult,
  IndividualFinanceSendInvoiceResult,
} from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

interface IndividualFinanceInvoiceListResponse {
  data: IndividualFinanceInvoice[];
  pagination: PaginationMeta;
  summary: IndividualFinanceInvoiceListSummary;
}

interface IndividualFinanceInvoiceDetailResponse {
  data?: IndividualFinanceInvoiceDetail;
}

const emptyInvoiceListResponse: IndividualFinanceInvoiceListResponse = {
  data: [],
  pagination: {
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 0,
  },
  summary: {
    total: 0,
    draft: 0,
    sent: 0,
    paid: 0,
    cancelled: 0,
    overdue: 0,
    outstanding_total: 0,
    collected_total: 0,
  },
};

export function useIndividualInvoices(params?: IndividualFinanceInvoiceListParams) {
  return useQuery<IndividualFinanceInvoiceListResponse>({
    queryKey: individualQueryKeys.financeInvoices(params),
    queryFn: async () => {
      const response = await apiClient.get<{
        data?: IndividualFinanceInvoice[];
        pagination?: PaginationMeta;
        summary?: IndividualFinanceInvoiceListSummary;
      }>("/individual/finance/invoices", {
        params,
      });
      const payload = response.data;

      return {
        data: Array.isArray(payload?.data)
          ? payload.data
          : emptyInvoiceListResponse.data,
        pagination: payload?.pagination ?? emptyInvoiceListResponse.pagination,
        summary: payload?.summary ?? emptyInvoiceListResponse.summary,
      };
    },
  });
}

export function useCreateIndividualInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: IndividualFinanceInvoiceInput) => {
      const response = await apiClient.post<{ data: IndividualFinanceInvoice }>(
        "/individual/finance/invoices",
        payload,
      );
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeInvoicesRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeReportsRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeClientsRoot(),
      });
    },
  });
}

export function useUpdateIndividualInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: IndividualFinanceInvoicePatch;
    }) => {
      const response = await apiClient.patch<{ data: IndividualFinanceInvoice }>(
        `/individual/finance/invoices/${id}`,
        patch,
      );
      return response.data.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeInvoicesRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeInvoice(variables.id),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeReportsRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeClientsRoot(),
      });
    },
  });
}

export function useSendInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.post<{
        data: IndividualFinanceSendInvoiceResult;
      }>(`/individual/finance/invoices/${id}/send`);
      return response.data.data;
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeInvoicesRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeInvoice(id),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeReportsRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeClientsRoot(),
      });
    },
  });
}

export function useMarkPaidInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.post<{
        data: IndividualFinanceRecordPaymentResult;
      }>(`/individual/finance/invoices/${id}/mark-paid`);
      return response.data.data;
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeInvoicesRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeInvoice(id),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeReportsRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeClientsRoot(),
      });
    },
  });
}

export function useRecordInvoicePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      invoiceId,
      payload,
    }: {
      invoiceId: string;
      payload: {
        entry_type?: IndividualFinancePaymentEntryType;
        amount: number;
        payment_date?: string | null;
        reference?: string | null;
        note?: string | null;
      };
    }) => {
      const response = await apiClient.post<{
        data: IndividualFinanceRecordPaymentResult;
      }>(`/individual/finance/invoices/${invoiceId}/payments`, payload);
      return response.data.data;
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeInvoicesRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeInvoice(vars.invoiceId),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeReportsRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeClientsRoot(),
      });
    },
  });
}

export function useDeleteIndividualInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/individual/finance/invoices/${id}`);
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeInvoicesRoot(),
      });
      queryClient.removeQueries({
        queryKey: individualQueryKeys.financeInvoice(id),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeReportsRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeClientsRoot(),
      });
    },
  });
}

export function useIndividualInvoice(id: string | undefined) {
  return useQuery<IndividualFinanceInvoiceDetail>({
    queryKey: individualQueryKeys.financeInvoice(id ?? null),
    enabled: Boolean(id),
    queryFn: async () => {
      const response = await apiClient.get<IndividualFinanceInvoiceDetailResponse>(
        `/individual/finance/invoices/${id}`,
      );
      if (!response.data?.data) {
        throw new Error("Invoice detail response was empty.");
      }
      return response.data.data;
    },
  });
}

export function useCreateInvoiceLineItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      invoiceId,
      payload,
    }: {
      invoiceId: string;
      payload: IndividualFinanceLineItemInput;
    }) => {
      const response = await apiClient.post<{ data: IndividualFinanceLineItem }>(
        `/individual/finance/invoices/${invoiceId}/line-items`,
        payload,
      );
      return response.data.data;
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeInvoice(vars.invoiceId),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeInvoicesRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeReportsRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeClientsRoot(),
      });
    },
  });
}

export function useUpdateInvoiceLineItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      invoiceId,
      itemId,
      patch,
    }: {
      invoiceId: string;
      itemId: string;
      patch: Partial<IndividualFinanceLineItemInput>;
    }) => {
      const response = await apiClient.patch<{ data: IndividualFinanceLineItem }>(
        `/individual/finance/invoices/${invoiceId}/line-items/${itemId}`,
        patch,
      );
      return response.data.data;
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeInvoice(vars.invoiceId),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeInvoicesRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeReportsRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeClientsRoot(),
      });
    },
  });
}

export function useDeleteInvoiceLineItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      invoiceId,
      itemId,
    }: {
      invoiceId: string;
      itemId: string;
    }) => {
      await apiClient.delete(
        `/individual/finance/invoices/${invoiceId}/line-items/${itemId}`,
      );
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeInvoice(vars.invoiceId),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeInvoicesRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeReportsRoot(),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.financeClientsRoot(),
      });
    },
  });
}
