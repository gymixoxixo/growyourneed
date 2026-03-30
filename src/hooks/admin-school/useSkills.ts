import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type { Skill, CreateSkillPayload, UpdateSkillPayload } from '../../types';

export function useSkills(filters?: { student_id?: string; category?: string }) {
  return useQuery<Skill[]>({
    queryKey: ['skills', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.student_id) params.append('student_id', filters.student_id);
      if (filters?.category) params.append('category', filters.category);
      const query = params.toString();
      const { data } = await apiClient.get(`/skills${query ? `?${query}` : ''}`);
      return data.data;
    },
  });
}

export function useSkill(id: string) {
  return useQuery<Skill>({
    queryKey: ['skills', id],
    queryFn: async () => {
      const { data } = await apiClient.get(`/skills/${id}`);
      return data.data;
    },
    enabled: !!id,
  });
}

export function useCreateSkill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (skill: CreateSkillPayload) => {
      const { data } = await apiClient.post('/skills', skill);
      return data.data as Skill;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['skills'] }),
  });
}

export function useUpdateSkill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...skill }: UpdateSkillPayload) => {
      const { data } = await apiClient.put(`/skills/${id}`, skill);
      return data.data as Skill;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['skills'] }),
  });
}

export function useVerifySkill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.patch(`/skills/${id}/verify`);
      return data.data as Skill;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['skills'] }),
  });
}

export function useDeleteSkill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/skills/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['skills'] }),
  });
}
