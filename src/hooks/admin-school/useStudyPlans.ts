import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import type {
  AdminStudentGrowthDeleteResult,
  AdminStudyPlan,
  AdminStudyPlanCreatePayload,
  AdminStudyPlanDeleteResponse,
  AdminStudyPlanFilters,
  AdminStudyPlanGeneratePayload,
  AdminStudyPlanListResponse,
  AdminStudyPlanProgressPayload,
  AdminStudyPlanResponse,
  AdminStudyPlanUpdatePayload,
} from "../../../shared/admin-student-growth";
import apiClient from "../../lib/api-client";

export type StudyPlan = AdminStudyPlan;
export type CreateStudyPlanPayload = AdminStudyPlanCreatePayload;
export type UpdateStudyPlanPayload = AdminStudyPlanUpdatePayload;
export type GenerateStudyPlanPayload = AdminStudyPlanGeneratePayload;
export type StudyPlanProgressPayload = AdminStudyPlanProgressPayload;

export const ADMIN_STUDY_PLANS_QUERY_KEY = ["admin-study-plans"] as const;

function buildStudyPlanParams(
  filters?: AdminStudyPlanFilters,
): AdminStudyPlanFilters | undefined {
  const params: AdminStudyPlanFilters = {};

  if (filters?.student_id) {
    params.student_id = filters.student_id;
  }
  if (filters?.status) {
    params.status = filters.status;
  }

  return Object.keys(params).length > 0 ? params : undefined;
}

function studyPlanFiltersKey(filters?: AdminStudyPlanFilters) {
  return {
    student_id: filters?.student_id ?? null,
    status: filters?.status ?? null,
  };
}

export function useStudyPlans(
  filters?: AdminStudyPlanFilters,
): UseQueryResult<StudyPlan[], Error> {
  return useQuery<StudyPlan[], Error>({
    queryKey: [...ADMIN_STUDY_PLANS_QUERY_KEY, studyPlanFiltersKey(filters)],
    queryFn: async () => {
      const params = buildStudyPlanParams(filters);
      const { data } = await apiClient.get<AdminStudyPlanListResponse>(
        "/study-plans",
        { params },
      );
      return data.data;
    },
  });
}

export function useStudyPlan(id: string): UseQueryResult<StudyPlan, Error> {
  return useQuery<StudyPlan, Error>({
    queryKey: [...ADMIN_STUDY_PLANS_QUERY_KEY, id],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminStudyPlanResponse>(
        `/study-plans/${id}`,
      );
      return data.data;
    },
    enabled: id.trim().length > 0,
  });
}

export function useCreateStudyPlan(): UseMutationResult<
  StudyPlan,
  Error,
  CreateStudyPlanPayload
> {
  const queryClient = useQueryClient();
  return useMutation<StudyPlan, Error, CreateStudyPlanPayload>({
    mutationFn: async (plan: CreateStudyPlanPayload) => {
      const { data } = await apiClient.post<AdminStudyPlanResponse>(
        "/study-plans",
        plan,
      );
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_STUDY_PLANS_QUERY_KEY,
      });
    },
  });
}

export function useGenerateStudyPlan(): UseMutationResult<
  StudyPlan,
  Error,
  GenerateStudyPlanPayload
> {
  const queryClient = useQueryClient();
  return useMutation<StudyPlan, Error, GenerateStudyPlanPayload>({
    mutationFn: async (payload: GenerateStudyPlanPayload) => {
      const { data } = await apiClient.post<AdminStudyPlanResponse>(
        "/study-plans/generate",
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_STUDY_PLANS_QUERY_KEY,
      });
    },
  });
}

export function useUpdateStudyPlan(): UseMutationResult<
  StudyPlan,
  Error,
  UpdateStudyPlanPayload
> {
  const queryClient = useQueryClient();
  return useMutation<StudyPlan, Error, UpdateStudyPlanPayload>({
    mutationFn: async ({ id, ...plan }: UpdateStudyPlanPayload) => {
      const { data } = await apiClient.put<AdminStudyPlanResponse>(
        `/study-plans/${id}`,
        plan,
      );
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_STUDY_PLANS_QUERY_KEY,
      });
    },
  });
}

export function useUpdateStudyPlanProgress(): UseMutationResult<
  StudyPlan,
  Error,
  StudyPlanProgressPayload
> {
  const queryClient = useQueryClient();
  return useMutation<StudyPlan, Error, StudyPlanProgressPayload>({
    mutationFn: async ({ id, ...payload }: StudyPlanProgressPayload) => {
      const { data } = await apiClient.patch<AdminStudyPlanResponse>(
        `/study-plans/${id}/progress`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_STUDY_PLANS_QUERY_KEY,
      });
    },
  });
}

export function useDeleteStudyPlan(): UseMutationResult<
  AdminStudentGrowthDeleteResult,
  Error,
  string
> {
  const queryClient = useQueryClient();
  return useMutation<AdminStudentGrowthDeleteResult, Error, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<AdminStudyPlanDeleteResponse>(
        `/study-plans/${id}`,
      );
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_STUDY_PLANS_QUERY_KEY,
      });
    },
  });
}
