import { useMutation, useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type {
  IndividualFinanceReportData,
  IndividualFinanceReportFilters,
} from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

const emptyFinanceReportData: IndividualFinanceReportData = {
  summary: {
    client_count: 0,
    invoice_count: 0,
    template_count: 0,
    total_invoiced: 0,
    total_collected: 0,
    outstanding_total: 0,
    overdue_total: 0,
    average_invoice_value: 0,
    paid_invoice_count: 0,
    sent_invoice_count: 0,
    draft_invoice_count: 0,
  },
  status_breakdown: [],
  monthly_trend: [],
  top_clients: [],
  recent_invoices: [],
};

export function useIndividualFinanceReports(filters?: IndividualFinanceReportFilters) {
  return useQuery<IndividualFinanceReportData>({
    queryKey: individualQueryKeys.financeReports(filters),
    queryFn: async () => {
      const response = await apiClient.get<{ data?: IndividualFinanceReportData }>(
        "/individual/finance/reports",
        {
          params: filters,
        },
      );
      return response.data?.data ?? emptyFinanceReportData;
    },
  });
}

export function useExportIndividualFinanceReport() {
  return useMutation<void, Error, IndividualFinanceReportFilters | undefined>({
    mutationFn: async (filters) => {
      const response = await apiClient.get("/individual/finance/reports/export", {
        params: filters,
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(
        new Blob([response.data as BlobPart], { type: "text/csv;charset=utf-8;" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute(
        "download",
        `individual-finance-report-${new Date().toISOString().slice(0, 10)}.csv`,
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    },
  });
}
