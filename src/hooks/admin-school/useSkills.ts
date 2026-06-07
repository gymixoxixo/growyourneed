import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import type {
  AdminSkill,
  AdminSkillCreatePayload,
  AdminSkillDeleteResponse,
  AdminSkillFilters,
  AdminSkillListResponse,
  AdminSkillResponse,
  AdminSkillUpdatePayload,
  AdminStudentGrowthDeleteResult,
} from "../../../shared/admin-student-growth";
import apiClient from "../../lib/api-client";

export type Skill = AdminSkill;
export type CreateSkillPayload = AdminSkillCreatePayload;
export type UpdateSkillPayload = AdminSkillUpdatePayload;

export const ADMIN_SKILLS_QUERY_KEY = ["admin-skills"] as const;

function buildSkillParams(
  filters?: AdminSkillFilters,
): AdminSkillFilters | undefined {
  const params: AdminSkillFilters = {};

  if (filters?.student_id) {
    params.student_id = filters.student_id;
  }
  if (filters?.category) {
    params.category = filters.category;
  }
  if (filters?.search) {
    params.search = filters.search;
  }

  return Object.keys(params).length > 0 ? params : undefined;
}

function skillFiltersKey(filters?: AdminSkillFilters) {
  return {
    student_id: filters?.student_id ?? null,
    category: filters?.category ?? null,
    search: filters?.search ?? null,
  };
}

export function useSkills(
  filters?: AdminSkillFilters,
): UseQueryResult<Skill[], Error> {
  return useQuery<Skill[], Error>({
    queryKey: [...ADMIN_SKILLS_QUERY_KEY, skillFiltersKey(filters)],
    queryFn: async () => {
      const params = buildSkillParams(filters);
      const { data } = await apiClient.get<AdminSkillListResponse>("/skills", {
        params,
      });
      return data.data;
    },
  });
}

export function useSkill(id: string): UseQueryResult<Skill, Error> {
  return useQuery<Skill, Error>({
    queryKey: [...ADMIN_SKILLS_QUERY_KEY, id],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminSkillResponse>(`/skills/${id}`);
      return data.data;
    },
    enabled: id.trim().length > 0,
  });
}

export function useCreateSkill(): UseMutationResult<
  Skill,
  Error,
  CreateSkillPayload
> {
  const queryClient = useQueryClient();
  return useMutation<Skill, Error, CreateSkillPayload>({
    mutationFn: async (skill: CreateSkillPayload) => {
      const { data } = await apiClient.post<AdminSkillResponse>(
        "/skills",
        skill,
      );
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_SKILLS_QUERY_KEY });
    },
  });
}

export function useUpdateSkill(): UseMutationResult<
  Skill,
  Error,
  UpdateSkillPayload
> {
  const queryClient = useQueryClient();
  return useMutation<Skill, Error, UpdateSkillPayload>({
    mutationFn: async ({ id, ...skill }: UpdateSkillPayload) => {
      const { data } = await apiClient.put<AdminSkillResponse>(
        `/skills/${id}`,
        skill,
      );
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_SKILLS_QUERY_KEY });
    },
  });
}

export function useVerifySkill(): UseMutationResult<Skill, Error, string> {
  const queryClient = useQueryClient();
  return useMutation<Skill, Error, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.patch<AdminSkillResponse>(
        `/skills/${id}/verify`,
      );
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_SKILLS_QUERY_KEY });
    },
  });
}

export function useDeleteSkill(): UseMutationResult<
  AdminStudentGrowthDeleteResult,
  Error,
  string
> {
  const queryClient = useQueryClient();
  return useMutation<AdminStudentGrowthDeleteResult, Error, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<AdminSkillDeleteResponse>(
        `/skills/${id}`,
      );
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_SKILLS_QUERY_KEY });
    },
  });
}
