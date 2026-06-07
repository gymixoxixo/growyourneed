import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminPayrollCreatePayload,
  AdminPayrollDeleteResponse,
  AdminPayrollFilters,
  AdminPayrollListResponse,
  AdminPayrollPagination,
  AdminPayrollRecord,
  AdminPayrollResponse,
  AdminPayrollStatus,
  AdminPayrollUpdatePayload,
} from "../../../shared/admin-payroll";
import type {
  AdminRecruitmentCreatePayload,
  AdminRecruitmentDeleteResponse,
  AdminRecruitmentFilters,
  AdminRecruitmentListResponse,
  AdminRecruitmentPosting,
  AdminRecruitmentResponse,
  AdminRecruitmentStatus,
  AdminRecruitmentUpdatePayload,
} from "../../../shared/admin-recruitment";
import apiClient from "../../lib/api-client";

const PAYROLL_QUERY_KEY = ["payroll"] as const;
const RECRUITMENT_QUERY_KEY = ["recruitment"] as const;

export type Payroll = AdminPayrollRecord;
export type PayrollStatus = AdminPayrollStatus;
export type CreatePayrollPayload = AdminPayrollCreatePayload;
export type UpdatePayrollPayload = AdminPayrollUpdatePayload;
export type PayrollPagination = AdminPayrollPagination;
export type Recruitment = AdminRecruitmentPosting;
export type RecruitmentStatus = AdminRecruitmentStatus;
export type CreateRecruitmentPayload = AdminRecruitmentCreatePayload;
export type UpdateRecruitmentPayload = AdminRecruitmentUpdatePayload;

function payrollFiltersKey(filters?: AdminPayrollFilters) {
  return {
    status: filters?.status ?? null,
    pay_period: filters?.pay_period ?? null,
    user_id: filters?.user_id ?? null,
    search: filters?.search ?? null,
    page: filters?.page ?? null,
    limit: filters?.limit ?? null,
  };
}

function payrollRequestParams(filters?: AdminPayrollFilters) {
  return {
    status: filters?.status || undefined,
    pay_period: filters?.pay_period || undefined,
    user_id: filters?.user_id || undefined,
    search: filters?.search || undefined,
    page: filters?.page || undefined,
    limit: filters?.limit || undefined,
  };
}

function recruitmentFiltersKey(filters?: AdminRecruitmentFilters) {
  return {
    status: filters?.status ?? null,
    department: filters?.department ?? null,
    search: filters?.search ?? null,
  };
}

function textParam(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function usePayroll(filters?: AdminPayrollFilters) {
  return useQuery<AdminPayrollRecord[]>({
    queryKey: [...PAYROLL_QUERY_KEY, payrollFiltersKey(filters)],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminPayrollListResponse>(
        "/payroll",
        { params: payrollRequestParams(filters) },
      );
      return data.data;
    },
  });
}

export function usePayrollList(filters?: AdminPayrollFilters) {
  return useQuery<AdminPayrollListResponse>({
    queryKey: [...PAYROLL_QUERY_KEY, "list", payrollFiltersKey(filters)],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminPayrollListResponse>(
        "/payroll",
        { params: payrollRequestParams(filters) },
      );
      return data;
    },
  });
}

export function useCreatePayroll() {
  const queryClient = useQueryClient();
  return useMutation<AdminPayrollRecord, Error, AdminPayrollCreatePayload>({
    mutationFn: async (payroll) => {
      const { data } = await apiClient.post<AdminPayrollResponse>(
        "/payroll",
        payroll,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: PAYROLL_QUERY_KEY }),
  });
}

export function useUpdatePayroll() {
  const queryClient = useQueryClient();
  return useMutation<AdminPayrollRecord, Error, AdminPayrollUpdatePayload>({
    mutationFn: async ({ id, ...payroll }) => {
      const { data } = await apiClient.put<AdminPayrollResponse>(
        `/payroll/${id}`,
        payroll,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: PAYROLL_QUERY_KEY }),
  });
}

export function useDeletePayroll() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminPayrollDeleteResponse>(
        `/payroll/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: PAYROLL_QUERY_KEY }),
  });
}

export function useHRRecruitment(filters?: AdminRecruitmentFilters) {
  return useQuery<AdminRecruitmentPosting[]>({
    queryKey: [...RECRUITMENT_QUERY_KEY, recruitmentFiltersKey(filters)],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminRecruitmentListResponse>(
        "/recruitment",
        {
          params: {
            status: filters?.status,
            department: textParam(filters?.department),
            search: textParam(filters?.search),
          },
        },
      );
      return data.data;
    },
  });
}

export function useCreateJob() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminRecruitmentPosting,
    Error,
    AdminRecruitmentCreatePayload
  >({
    mutationFn: async (job) => {
      const { data } = await apiClient.post<AdminRecruitmentResponse>(
        "/recruitment",
        job,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: RECRUITMENT_QUERY_KEY }),
  });
}

export function useUpdateJob() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminRecruitmentPosting,
    Error,
    AdminRecruitmentUpdatePayload
  >({
    mutationFn: async ({ id, ...job }) => {
      const { data } = await apiClient.put<AdminRecruitmentResponse>(
        `/recruitment/${id}`,
        job,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: RECRUITMENT_QUERY_KEY }),
  });
}

export function useDeleteJob() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminRecruitmentDeleteResponse>(
        `/recruitment/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: RECRUITMENT_QUERY_KEY }),
  });
}
