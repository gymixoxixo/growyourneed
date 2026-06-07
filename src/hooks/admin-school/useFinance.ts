import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type {
  AdminBudgetCreatePayload,
  AdminBudgetDeleteResponse,
  AdminBudgetFilters,
  AdminBudgetListResponse,
  AdminBudgetRecord,
  AdminBudgetResponse,
  AdminBudgetStatus,
  AdminBudgetUpdatePayload,
} from '../../../shared/admin-budget';

const BUDGETS_QUERY_KEY = ['budgets'] as const;

export type Budget = AdminBudgetRecord;
export type BudgetStatus = AdminBudgetStatus;
export type CreateBudgetPayload = AdminBudgetCreatePayload;
export type UpdateBudgetPayload = AdminBudgetUpdatePayload;

function budgetQueryKey(filters?: AdminBudgetFilters) {
  return [
    ...BUDGETS_QUERY_KEY,
    {
      fiscal_year: filters?.fiscal_year ?? '',
      department: filters?.department ?? '',
      status: filters?.status ?? '',
    },
  ] as const;
}

export function useBudgets(filters?: AdminBudgetFilters) {
  return useQuery<AdminBudgetRecord[]>({
    queryKey: budgetQueryKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminBudgetListResponse>('/budget', {
        params: {
          fiscal_year: filters?.fiscal_year || undefined,
          department: filters?.department || undefined,
          status: filters?.status || undefined,
        },
      });
      return data.data;
    },
  });
}

export function useCreateBudget() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (budget: AdminBudgetCreatePayload) => {
      const { data } = await apiClient.post<AdminBudgetResponse>('/budget', budget);
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: BUDGETS_QUERY_KEY }),
  });
}

export function useUpdateBudget() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...budget }: AdminBudgetUpdatePayload) => {
      const { data } = await apiClient.put<AdminBudgetResponse>(
        `/budget/${id}`,
        budget,
      );
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: BUDGETS_QUERY_KEY }),
  });
}

export function useDeleteBudget() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<AdminBudgetDeleteResponse>(
        `/budget/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: BUDGETS_QUERY_KEY }),
  });
}
