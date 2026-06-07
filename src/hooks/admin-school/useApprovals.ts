import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import type {
  AdminApproval,
  AdminApprovalActionPayload,
  AdminApprovalListFilters,
  AdminApprovalListResponse,
  AdminApprovalResponse,
} from "../../../shared/admin-approvals";
import apiClient from "../../lib/api-client";

const APPROVALS_QUERY_KEY = ["approvals"] as const;

export type Approval = AdminApproval;
export type ApprovalFilters = AdminApprovalListFilters;
export type ApprovalActionPayload = AdminApprovalActionPayload;

function approvalFiltersKey(filters?: AdminApprovalListFilters) {
  return {
    status: filters?.status ?? null,
    type: filters?.type ?? null,
  };
}

function approvalRequestParams(filters?: AdminApprovalListFilters) {
  return {
    status: filters?.status || undefined,
    type: filters?.type || undefined,
  };
}

export function useApprovals(filters?: AdminApprovalListFilters) {
  return useQuery<AdminApproval[]>({
    queryKey: [...APPROVALS_QUERY_KEY, approvalFiltersKey(filters)],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminApprovalListResponse>(
        "/approvals",
        { params: approvalRequestParams(filters) },
      );
      return data.data;
    },
  });
}

function useApprovalDecision(successMessage: string) {
  const queryClient = useQueryClient();
  return useMutation<AdminApproval, Error, AdminApprovalActionPayload>({
    mutationFn: async ({ type, id, decision, reason }) => {
      const { data } = await apiClient.post<AdminApprovalResponse>(
        `/approvals/${type}/${id}`,
        { decision, reason },
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: APPROVALS_QUERY_KEY });
      toast.success(successMessage);
    },
    onError: (error) => {
      toast.error(error.message || "Approval action failed");
    },
  });
}

export function useApproveItem() {
  return useApprovalDecision("Item approved");
}

export function useRejectItem() {
  return useApprovalDecision("Item rejected");
}
