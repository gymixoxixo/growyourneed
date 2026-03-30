import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";

export interface Invoice {
  id: string;
  invoice_number: string;
  type: "sent" | "received";
  student_id: string | null;
  student_name: string | null;
  vendor_name: string | null;
  amount: number;
  status: "paid" | "pending" | "overdue" | "cancelled";
  due_date: string;
  description: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface CreateInvoicePayload {
  type: "sent" | "received";
  student_id?: string;
  vendor_name?: string;
  amount: number;
  due_date: string;
  status?: "paid" | "pending" | "overdue" | "cancelled";
  description?: string;
}

export function useInvoices(type?: "sent" | "received") {
  return useQuery({
    queryKey: ["invoices", type],
    queryFn: async () => {
      const params = type ? `?type=${type}` : "";
      const { data } = await apiClient.get(`/invoices${params}`);
      return data.data as Invoice[];
    },
  });
}

export function useCreateInvoice() {
  const queryClient = useQueryClient();
  return useMutation<Invoice, ApiError, CreateInvoicePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post("/invoices", payload);
      return data.data as Invoice;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      toast.success("Invoice created successfully");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to create invoice");
    },
  });
}

export function useUpdateInvoice() {
  const queryClient = useQueryClient();
  return useMutation<
    Invoice,
    ApiError,
    { id: string } & Partial<CreateInvoicePayload>
  >({
    mutationFn: async ({ id, ...invoice }) => {
      const { data } = await apiClient.put(`/invoices/${id}`, invoice);
      return data.data as Invoice;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      toast.success("Invoice updated successfully");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to update invoice");
    },
  });
}

export function useDeleteInvoice() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`/invoices/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      toast.success("Invoice deleted successfully");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to delete invoice");
    },
  });
}
