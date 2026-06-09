import { useMutation, useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";
import type {
  IndividualFinanceReportData,
  IndividualFinanceReportFilters,
} from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

interface IndividualApiResponse<T> {
  status: "success";
  data: T;
}

const normalizeFinanceReportFilters = (
  filters?: IndividualFinanceReportFilters,
): IndividualFinanceReportFilters => ({
  start_date: filters?.start_date?.trim() || undefined,
  end_date: filters?.end_date?.trim() || undefined,
  client_id: filters?.client_id?.trim() || undefined,
  status: filters?.status ?? "all",
});

export function useIndividualFinanceReports(filters?: IndividualFinanceReportFilters) {
  const normalizedFilters = normalizeFinanceReportFilters(filters);

  return useQuery<IndividualFinanceReportData>({
    queryKey: individualQueryKeys.financeReports(normalizedFilters),
    queryFn: async () => {
      const { data } = await apiClient.get<IndividualApiResponse<IndividualFinanceReportData>>(
        "/individual/finance/reports",
        {
          params: normalizedFilters,
        },
      );
      return data.data;
    },
  });
}

export function useExportIndividualFinanceReport() {
  return useMutation<void, ApiError, IndividualFinanceReportFilters | undefined>({
    mutationFn: async (filters) => {
      const normalizedFilters = normalizeFinanceReportFilters(filters);
      const response = await apiClient.get("/individual/finance/reports/export", {
        params: normalizedFilters,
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
