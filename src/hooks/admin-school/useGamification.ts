import { useQuery } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type { GamificationSummary } from '../../types';

export function useGamification() {
  return useQuery<GamificationSummary>({
    queryKey: ['gamification'],
    queryFn: async () => {
      const { data } = await apiClient.get('/gamification');
      return data.data;
    },
  });
}
