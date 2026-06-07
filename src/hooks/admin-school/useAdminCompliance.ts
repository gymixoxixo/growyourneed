import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminComplianceGeneratePayload,
  AdminComplianceGenerateResponse,
  AdminComplianceGenerateResult,
  AdminComplianceListResponse,
  AdminComplianceReport,
  AdminComplianceReportFilters,
  AdminComplianceReportStatus,
  AdminComplianceReportType,
  AdminComplianceReportTypesResponse,
  AdminComplianceSubmitResponse,
} from "../../../shared/admin-compliance";
import apiClient from "../../lib/api-client";

export type ComplianceReport = AdminComplianceReport;
export type ComplianceReportFilters = AdminComplianceReportFilters;
export type ComplianceReportStatus = AdminComplianceReportStatus;
export type ComplianceReportType = AdminComplianceReportType;
export type GenerateReportPayload = AdminComplianceGeneratePayload;

const COMPLIANCE_REPORTS_QUERY_KEY = ["compliance-reports"] as const;
const COMPLIANCE_REPORT_TYPES_QUERY_KEY = ["compliance-report-types"] as const;

function complianceReportsKey(filters?: AdminComplianceReportFilters) {
  return [
    ...COMPLIANCE_REPORTS_QUERY_KEY,
    {
      report_type: filters?.report_type ?? "",
      status: filters?.status ?? "",
    },
  ] as const;
}

export function useComplianceReports(filters?: AdminComplianceReportFilters) {
  return useQuery<AdminComplianceReport[], Error>({
    queryKey: complianceReportsKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminComplianceListResponse>(
        "/admin/compliance",
        {
          params: {
            report_type: filters?.report_type,
            status: filters?.status,
          },
        },
      );
      return data.data;
    },
  });
}

export function useComplianceReportTypes() {
  return useQuery<AdminComplianceReportType[], Error>({
    queryKey: COMPLIANCE_REPORT_TYPES_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<AdminComplianceReportTypesResponse>(
        "/admin/compliance/report-types",
      );
      return data.data;
    },
    staleTime: Infinity,
  });
}

export function useGenerateComplianceReport() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminComplianceGenerateResult,
    Error,
    AdminComplianceGeneratePayload
  >({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminComplianceGenerateResponse>(
        "/admin/compliance/generate",
        payload,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: COMPLIANCE_REPORTS_QUERY_KEY }),
  });
}

export function useSubmitComplianceReport() {
  const queryClient = useQueryClient();
  return useMutation<AdminComplianceReport, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.patch<AdminComplianceSubmitResponse>(
        `/admin/compliance/${id}/submit`,
        {},
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: COMPLIANCE_REPORTS_QUERY_KEY }),
  });
}
