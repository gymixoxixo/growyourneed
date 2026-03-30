import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';

export interface Alumni {
  id: string;
  name: string;
  email: string;
  phone: string;
  graduation_year: number;
  degree: string;
  department: string;
  current_company: string;
  current_position: string;
  location: string;
  linkedin_url: string;
  engagement_level: string;
  total_donations: number;
  notes: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AlumniDonation {
  id: string;
  alumni_id: string;
  amount: number;
  purpose: string;
  date: string;
  payment_method: string;
  receipt_number: string;
  status: string;
  school_id: string;
  created_at: string;
  // joined
  alumni_name?: string;
}

export interface CreateAlumniPayload {
  name: string;
  email?: string;
  phone?: string;
  graduation_year: number;
  degree?: string;
  department?: string;
  current_company?: string;
  current_position?: string;
  location?: string;
  linkedin_url?: string;
  engagement_level?: string;
  notes?: string;
}

export interface CreateDonationPayload {
  amount: number;
  purpose?: string;
  date: string;
  payment_method?: string;
  receipt_number?: string;
  status?: string;
}

export function useAlumni(filters?: { graduation_year?: string; engagement_level?: string; department?: string }) {
  return useQuery({
    queryKey: ['alumni', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.graduation_year) params.set('graduation_year', filters.graduation_year);
      if (filters?.engagement_level) params.set('engagement_level', filters.engagement_level);
      if (filters?.department) params.set('department', filters.department);
      const q = params.toString();
      const { data } = await apiClient.get(`/alumni${q ? `?${q}` : ''}`);
      return data.data as Alumni[];
    },
  });
}

export function useCreateAlumni() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateAlumniPayload) => {
      const { data } = await apiClient.post('/alumni', payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alumni'] }),
  });
}

export function useUpdateAlumni() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: string } & Partial<CreateAlumniPayload>) => {
      const { data } = await apiClient.put(`/alumni/${id}`, payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alumni'] }),
  });
}

export function useDeleteAlumni() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/alumni/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alumni'] }),
  });
}

export function useAlumniDonations(alumniId: string) {
  return useQuery({
    queryKey: ['alumni-donations', alumniId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/alumni/${alumniId}/donations`);
      return data.data as AlumniDonation[];
    },
    enabled: !!alumniId,
  });
}

export function useCreateAlumniDonation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ alumniId, ...payload }: { alumniId: string } & CreateDonationPayload) => {
      const { data } = await apiClient.post(`/alumni/${alumniId}/donations`, payload);
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['alumni-donations'] });
      qc.invalidateQueries({ queryKey: ['alumni'] });
      qc.invalidateQueries({ queryKey: ['alumni-stats'] });
    },
  });
}

export function useAlumniStats() {
  return useQuery({
    queryKey: ['alumni-stats'],
    queryFn: async () => {
      const { data } = await apiClient.get('/alumni/stats/summary');
      return data.data as {
        total_alumni: number;
        active_alumni: number;
        total_donations: number;
        by_year: Array<{ graduation_year: number; count: number }>;
      };
    },
  });
}
