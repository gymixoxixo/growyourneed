import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import type {
  AdminMilestone,
  AdminMilestoneCreatePayload,
  AdminMilestoneDeleteResponse,
  AdminMilestoneFilters,
  AdminMilestoneListResponse,
  AdminMilestoneResponse,
  AdminMilestoneUpdatePayload,
  AdminProgressFilters,
  AdminSchoolProgressData,
  AdminSchoolProgressResponse,
  AdminStudentProgressData,
  AdminStudentProgressResponse,
} from "../../../shared/admin-strategic-goals";
import apiClient from "../../lib/api-client";

const MILESTONES_QUERY_KEY = ["milestones"] as const;
const PROGRESS_QUERY_KEY = ["progress"] as const;

export type Milestone = AdminMilestone;
export type CreateMilestonePayload = AdminMilestoneCreatePayload;
export type UpdateMilestonePayload = AdminMilestoneUpdatePayload;

function milestonesQueryKey(filters?: AdminMilestoneFilters) {
  return [
    ...MILESTONES_QUERY_KEY,
    {
      status: filters?.status ?? "",
      objective_id: filters?.objective_id ?? "",
    },
  ] as const;
}

function progressQueryKey(filters?: AdminProgressFilters) {
  return [
    ...PROGRESS_QUERY_KEY,
    {
      student_id: filters?.student_id ?? "",
    },
  ] as const;
}

function enumParam<T extends string>(value?: T) {
  return value;
}

function textParam(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function useMilestones(filters?: AdminMilestoneFilters) {
  return useQuery<AdminMilestone[]>({
    queryKey: milestonesQueryKey(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminMilestoneListResponse>(
        "/milestones",
        {
          params: {
            status: enumParam(filters?.status),
            objective_id: textParam(filters?.objective_id),
          },
        },
      );
      return data.data;
    },
  });
}

export function useCreateMilestone() {
  const queryClient = useQueryClient();
  return useMutation<AdminMilestone, Error, AdminMilestoneCreatePayload>({
    mutationFn: async (milestone) => {
      const { data } = await apiClient.post<AdminMilestoneResponse>(
        "/milestones",
        milestone,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: MILESTONES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PROGRESS_QUERY_KEY });
    },
  });
}

export function useUpdateMilestone() {
  const queryClient = useQueryClient();
  return useMutation<AdminMilestone, Error, AdminMilestoneUpdatePayload>({
    mutationFn: async ({ id, ...milestone }) => {
      const { data } = await apiClient.put<AdminMilestoneResponse>(
        `/milestones/${id}`,
        milestone,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: MILESTONES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PROGRESS_QUERY_KEY });
    },
  });
}

export function useDeleteMilestone() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminMilestoneDeleteResponse>(
        `/milestones/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: MILESTONES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PROGRESS_QUERY_KEY });
    },
  });
}

export function useProgress(): UseQueryResult<AdminSchoolProgressData, Error>;
export function useProgress(
  filters: AdminProgressFilters & { student_id: string },
): UseQueryResult<AdminStudentProgressData, Error>;
export function useProgress(filters?: AdminProgressFilters) {
  return useQuery<AdminSchoolProgressData | AdminStudentProgressData>({
    queryKey: progressQueryKey(filters),
    queryFn: async () => {
      if (filters?.student_id) {
        const { data } = await apiClient.get<AdminStudentProgressResponse>(
          "/progress",
          {
            params: {
              student_id: filters.student_id,
            },
          },
        );
        return data.data;
      }

      const { data } =
        await apiClient.get<AdminSchoolProgressResponse>("/progress");
      return data.data;
    },
  });
}
