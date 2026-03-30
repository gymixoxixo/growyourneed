import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';

export interface CustomForm {
  id: string;
  title: string;
  description: string;
  form_type: string;
  fields: string;
  target_audience: string;
  is_active: number;
  starts_at: string | null;
  ends_at: string | null;
  response_count: number;
  created_by: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface FormResponse {
  id: string;
  form_id: string;
  respondent_id: string;
  respondent_name: string;
  respondent_email: string;
  answers: string;
  submitted_at: string;
  school_id: string;
}

export interface CreateCustomFormPayload {
  title: string;
  description?: string;
  form_type?: string;
  fields: string;
  target_audience?: string;
  is_active?: number;
  starts_at?: string;
  ends_at?: string;
}

export interface SubmitFormResponsePayload {
  respondent_id?: string;
  respondent_name: string;
  respondent_email?: string;
  answers: string;
}

export function useCustomForms(filters?: { form_type?: string; is_active?: string }) {
  return useQuery({
    queryKey: ['custom-forms', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.form_type) params.set('form_type', filters.form_type);
      if (filters?.is_active) params.set('is_active', filters.is_active);
      const q = params.toString();
      const { data } = await apiClient.get(`/custom-forms${q ? `?${q}` : ''}`);
      return data.data as CustomForm[];
    },
  });
}

export function useCustomForm(id: string) {
  return useQuery({
    queryKey: ['custom-forms', id],
    queryFn: async () => {
      const { data } = await apiClient.get(`/custom-forms/${id}`);
      return data.data as { form: CustomForm; responses: FormResponse[] };
    },
    enabled: !!id,
  });
}

export function useCreateCustomForm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateCustomFormPayload) => {
      const { data } = await apiClient.post('/custom-forms', payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['custom-forms'] }),
  });
}

export function useUpdateCustomForm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: string } & Partial<CreateCustomFormPayload>) => {
      const { data } = await apiClient.put(`/custom-forms/${id}`, payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['custom-forms'] }),
  });
}

export function useDeleteCustomForm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/custom-forms/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['custom-forms'] }),
  });
}

export function useSubmitFormResponse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ formId, ...payload }: { formId: string } & SubmitFormResponsePayload) => {
      const { data } = await apiClient.post(`/custom-forms/${formId}/respond`, payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['custom-forms'] }),
  });
}
