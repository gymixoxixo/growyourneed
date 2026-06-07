import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { ApiError, PaginationMeta } from "../../types";
import type {
  IndividualFinanceInvoice,
  IndividualFinanceInvoiceDetail,
  IndividualFinanceInvoiceInput,
  IndividualFinanceInvoiceListParams,
  IndividualFinanceInvoiceListSummary,
  IndividualFinanceInvoicePatch,
  IndividualFinanceLineItem,
  IndividualFinanceLineItemInput,
  IndividualFinanceDeletePaymentResult,
  IndividualFinancePaymentInput,
  IndividualFinancePaymentPatch,
  IndividualFinanceRecordPaymentResult,
  IndividualFinanceSendInvoicePayload,
  IndividualFinanceSendInvoiceResult,
} from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";
import { invalidateIndividualFinanceSignalCaches } from "./cache";

interface IndividualFinanceInvoiceListResponse {
  status: "success";
  data: IndividualFinanceInvoice[];
  pagination: PaginationMeta;
  summary: IndividualFinanceInvoiceListSummary;
}

interface IndividualApiResponse<T> {
  status: "success";
  data: T;
}

const invalidateIndividualInvoiceMutationCaches = (
  queryClient: ReturnType<typeof useQueryClient>,
  invoiceId?: string | null,
) => {
  invalidateIndividualFinanceSignalCaches(queryClient);

  if (invoiceId) {
    queryClient.invalidateQueries({
      queryKey: individualQueryKeys.financeInvoice(invoiceId),
    });
  }
};

export function useIndividualInvoices(params?: IndividualFinanceInvoiceListParams) {
  return useQuery<IndividualFinanceInvoiceListResponse>({
    queryKey: individualQueryKeys.financeInvoices(params),
    queryFn: async () => {
      const response = await apiClient.get<IndividualFinanceInvoiceListResponse>(
        "/individual/finance/invoices",
        {
          params,
        },
      );
      const payload = response.data;

      if (
        !Array.isArray(payload.data) ||
        !payload.pagination ||
        !payload.summary
      ) {
        throw new Error("Invoice list response was incomplete.");
      }

      return payload;
    },
  });
}

export function useCreateIndividualInvoice() {
  const queryClient = useQueryClient();
  return useMutation<
    IndividualFinanceInvoice,
    ApiError,
    IndividualFinanceInvoiceInput
  >({
    mutationFn: async (payload) => {
      const response = await apiClient.post<
        IndividualApiResponse<IndividualFinanceInvoice>
      >("/individual/finance/invoices", payload);
      return response.data.data;
    },
    onSuccess: () => {
      invalidateIndividualFinanceSignalCaches(queryClient);
    },
  });
}

export function useUpdateIndividualInvoice() {
  const queryClient = useQueryClient();
  return useMutation<
    IndividualFinanceInvoice,
    ApiError,
    {
      id: string;
      patch: IndividualFinanceInvoicePatch;
    }
  >({
    mutationFn: async ({ id, patch }) => {
      const response = await apiClient.patch<
        IndividualApiResponse<IndividualFinanceInvoice>
      >(`/individual/finance/invoices/${id}`, patch);
      return response.data.data;
    },
    onSuccess: (_data, variables) => {
      invalidateIndividualInvoiceMutationCaches(queryClient, variables.id);
    },
  });
}

export function useSendInvoice() {
  const queryClient = useQueryClient();
  return useMutation<
    IndividualFinanceSendInvoiceResult,
    ApiError,
    IndividualFinanceSendInvoicePayload
  >({
    mutationFn: async ({ id, template_id }) => {
      const response = await apiClient.post<
        IndividualApiResponse<IndividualFinanceSendInvoiceResult>
      >(
        `/individual/finance/invoices/${id}/send`,
        template_id === undefined ? {} : { template_id },
      );
      return response.data.data;
    },
    onSuccess: (_data, variables) => {
      invalidateIndividualInvoiceMutationCaches(queryClient, variables.id);
    },
  });
}

export function useMarkPaidInvoice() {
  const queryClient = useQueryClient();
  return useMutation<
    IndividualFinanceRecordPaymentResult,
    ApiError,
    string
  >({
    mutationFn: async (id) => {
      const response = await apiClient.post<
        IndividualApiResponse<IndividualFinanceRecordPaymentResult>
      >(`/individual/finance/invoices/${id}/mark-paid`);
      return response.data.data;
    },
    onSuccess: (_data, id) => {
      invalidateIndividualInvoiceMutationCaches(queryClient, id);
    },
  });
}

export function useRecordInvoicePayment() {
  const queryClient = useQueryClient();
  return useMutation<
    IndividualFinanceRecordPaymentResult,
    ApiError,
    {
      invoiceId: string;
      payload: IndividualFinancePaymentInput;
    }
  >({
    mutationFn: async ({ invoiceId, payload }) => {
      const response = await apiClient.post<
        IndividualApiResponse<IndividualFinanceRecordPaymentResult>
      >(`/individual/finance/invoices/${invoiceId}/payments`, payload);
      return response.data.data;
    },
    onSuccess: (_data, vars) => {
      invalidateIndividualInvoiceMutationCaches(queryClient, vars.invoiceId);
    },
  });
}

export function useUpdateInvoicePayment() {
  const queryClient = useQueryClient();
  return useMutation<
    IndividualFinanceRecordPaymentResult,
    ApiError,
    {
      invoiceId: string;
      paymentId: string;
      patch: IndividualFinancePaymentPatch;
    }
  >({
    mutationFn: async ({ invoiceId, paymentId, patch }) => {
      const response = await apiClient.patch<
        IndividualApiResponse<IndividualFinanceRecordPaymentResult>
      >(`/individual/finance/invoices/${invoiceId}/payments/${paymentId}`, patch);
      return response.data.data;
    },
    onSuccess: (_data, vars) => {
      invalidateIndividualInvoiceMutationCaches(queryClient, vars.invoiceId);
    },
  });
}

export function useDeleteInvoicePayment() {
  const queryClient = useQueryClient();
  return useMutation<
    IndividualFinanceDeletePaymentResult,
    ApiError,
    {
      invoiceId: string;
      paymentId: string;
    }
  >({
    mutationFn: async ({ invoiceId, paymentId }) => {
      const response = await apiClient.delete<
        IndividualApiResponse<IndividualFinanceDeletePaymentResult>
      >(`/individual/finance/invoices/${invoiceId}/payments/${paymentId}`);
      return response.data.data;
    },
    onSuccess: (_data, vars) => {
      invalidateIndividualInvoiceMutationCaches(queryClient, vars.invoiceId);
    },
  });
}

export function useDeleteIndividualInvoice() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`/individual/finance/invoices/${id}`);
    },
    onSuccess: (_data, id) => {
      invalidateIndividualFinanceSignalCaches(queryClient);
      queryClient.removeQueries({
        queryKey: individualQueryKeys.financeInvoice(id),
      });
    },
  });
}

export function useIndividualInvoice(id: string | undefined) {
  return useQuery<IndividualFinanceInvoiceDetail>({
    queryKey: individualQueryKeys.financeInvoice(id ?? null),
    enabled: Boolean(id),
    queryFn: async () => {
      if (!id) {
        throw new Error("Invoice id is required.");
      }

      const response = await apiClient.get<
        IndividualApiResponse<IndividualFinanceInvoiceDetail>
      >(`/individual/finance/invoices/${id}`);
      return response.data.data;
    },
  });
}

export function useCreateInvoiceLineItem() {
  const queryClient = useQueryClient();
  return useMutation<
    IndividualFinanceLineItem,
    ApiError,
    {
      invoiceId: string;
      payload: IndividualFinanceLineItemInput;
    }
  >({
    mutationFn: async ({ invoiceId, payload }) => {
      const response = await apiClient.post<
        IndividualApiResponse<IndividualFinanceLineItem>
      >(`/individual/finance/invoices/${invoiceId}/line-items`, payload);
      return response.data.data;
    },
    onSuccess: (_data, vars) => {
      invalidateIndividualInvoiceMutationCaches(queryClient, vars.invoiceId);
    },
  });
}

export function useUpdateInvoiceLineItem() {
  const queryClient = useQueryClient();
  return useMutation<
    IndividualFinanceLineItem,
    ApiError,
    {
      invoiceId: string;
      itemId: string;
      patch: Partial<IndividualFinanceLineItemInput>;
    }
  >({
    mutationFn: async ({ invoiceId, itemId, patch }) => {
      const response = await apiClient.patch<
        IndividualApiResponse<IndividualFinanceLineItem>
      >(
        `/individual/finance/invoices/${invoiceId}/line-items/${itemId}`,
        patch,
      );
      return response.data.data;
    },
    onSuccess: (_data, vars) => {
      invalidateIndividualInvoiceMutationCaches(queryClient, vars.invoiceId);
    },
  });
}

export function useDeleteInvoiceLineItem() {
  const queryClient = useQueryClient();
  return useMutation<
    void,
    ApiError,
    {
      invoiceId: string;
      itemId: string;
    }
  >({
    mutationFn: async ({ invoiceId, itemId }) => {
      await apiClient.delete(
        `/individual/finance/invoices/${invoiceId}/line-items/${itemId}`,
      );
    },
    onSuccess: (_data, vars) => {
      invalidateIndividualInvoiceMutationCaches(queryClient, vars.invoiceId);
    },
  });
}
