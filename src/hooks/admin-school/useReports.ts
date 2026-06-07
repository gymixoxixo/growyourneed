import { useQuery } from "@tanstack/react-query";
import type {
  AdminAcademicReportData,
  AdminAcademicReportResponse,
  AdminFinancialReportData,
  AdminFinancialReportResponse,
  AdminReportAuditLogFilters,
  AdminReportAuditLogListData,
  AdminReportAuditLogListResponse,
} from "../../../shared/admin-reports";
import {
  adminReportsDefaultLimit,
  adminReportsDefaultPage,
} from "../../../shared/admin-reports";
import apiClient from "../../lib/api-client";

export type FinancialReportData = AdminFinancialReportData;
export type AcademicReportData = AdminAcademicReportData;
export type AuditLogReportData = AdminReportAuditLogListData;

export const adminReportQueryKeys = {
  root: ["reports"] as const,
  financial: () => ["reports", "financial"] as const,
  academic: () => ["reports", "academic"] as const,
  auditLogs: (filters: Required<AdminReportAuditLogFilters>) =>
    ["reports", "audit-logs", filters] as const,
};

function normalizedAuditLogFilters(
  filters?: AdminReportAuditLogFilters,
): Required<AdminReportAuditLogFilters> {
  return {
    page: filters?.page ?? adminReportsDefaultPage,
    limit: filters?.limit ?? adminReportsDefaultLimit,
  };
}

export function useFinancialReport() {
  return useQuery<AdminFinancialReportData>({
    queryKey: adminReportQueryKeys.financial(),
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminFinancialReportResponse>("/reports/financial");
      return data.data;
    },
  });
}

export function useAcademicReport() {
  return useQuery<AdminAcademicReportData>({
    queryKey: adminReportQueryKeys.academic(),
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminAcademicReportResponse>("/reports/academic");
      return data.data;
    },
  });
}

export function useAuditLogs(
  page = adminReportsDefaultPage,
  limit = adminReportsDefaultLimit,
) {
  const filters = normalizedAuditLogFilters({ page, limit });

  return useQuery<AdminReportAuditLogListData>({
    queryKey: adminReportQueryKeys.auditLogs(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminReportAuditLogListResponse>(
        "/reports",
        { params: filters },
      );
      return data.data;
    },
  });
}
