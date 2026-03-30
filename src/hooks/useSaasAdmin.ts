import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../lib/api-client";

export interface School {
  id: string;
  name: string;
  slug: string;
  plan: "starter" | "professional" | "enterprise";
  status: "trial" | "active" | "suspended" | "cancelled";
  max_students: number;
  max_teachers: number;
  admin_email: string;
  logo_url: string | null;
  timezone: string;
  country: string | null;
  trial_ends_at: string | null;
  created_at: string;
  updated_at: string;
  student_count: number;
  teacher_count: number;
}

export interface SaasStats {
  total_schools: number;
  active_schools: number;
  trial_schools: number;
  suspended_schools: number;
  starter_schools: number;
  professional_schools: number;
  enterprise_schools: number;
  total_students: number;
  total_teachers: number;
}

export interface CreateSchoolPayload {
  name: string;
  slug: string;
  plan: "starter" | "professional" | "enterprise";
  admin_email: string;
  max_students: number;
  max_teachers: number;
  timezone: string;
  country?: string;
  trial_ends_at?: string;
}

export interface UpdateSchoolPayload {
  name?: string;
  plan?: "starter" | "professional" | "enterprise";
  status?: "trial" | "active" | "suspended" | "cancelled";
  admin_email?: string;
  max_students?: number;
  max_teachers?: number;
  timezone?: string;
  country?: string;
  logo_url?: string | null;
  trial_ends_at?: string | null;
}

export function useSaasSchools() {
  return useQuery<School[]>({
    queryKey: ["saas", "schools"],
    queryFn: async () => {
      const { data } = await apiClient.get<{ status: string; data: School[] }>(
        "/saas",
      );
      return data.data;
    },
  });
}

export function useSaasStats() {
  return useQuery<SaasStats>({
    queryKey: ["saas", "stats"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: SaasStats;
      }>("/saas/stats");
      return data.data;
    },
  });
}

export function useSaasSchool(id: string) {
  return useQuery<School>({
    queryKey: ["saas", "school", id],
    queryFn: async () => {
      const { data } = await apiClient.get<{ status: string; data: School }>(
        `/saas/${id}`,
      );
      return data.data;
    },
    enabled: !!id,
  });
}

export function useCreateSchool() {
  const queryClient = useQueryClient();
  return useMutation<School, Error, CreateSchoolPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<{ status: string; data: School }>(
        "/saas",
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["saas"] });
    },
  });
}

export function useUpdateSchool() {
  const queryClient = useQueryClient();
  return useMutation<
    School,
    Error,
    { id: string; payload: UpdateSchoolPayload }
  >({
    mutationFn: async ({ id, payload }) => {
      const { data } = await apiClient.put<{
        status: string;
        data: School;
      }>(`/saas/${id}`, payload);
      return data.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["saas"] });
      queryClient.invalidateQueries({
        queryKey: ["saas", "school", variables.id],
      });
    },
  });
}

export function useSuspendSchool() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string; status: string }, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string; status: string };
      }>(`/saas/${id}/suspend`);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["saas"] });
    },
  });
}

export function useActivateSchool() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string; status: string }, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string; status: string };
      }>(`/saas/${id}/activate`);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["saas"] });
    },
  });
}

export function useDeleteSchool() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string; status: string }, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<{
        status: string;
        data: { id: string; status: string };
      }>(`/saas/${id}`);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["saas"] });
    },
  });
}

// ── Billing / usage types ─────────────────────────────────────────────────────

export type BillingEventType =
  | "plan_change"
  | "trial_extension"
  | "payment"
  | "refund"
  | "suspension"
  | "reactivation"
  | "cancellation"
  | "note";

export interface BillingEvent {
  id: string;
  school_id: string;
  event_type: BillingEventType;
  old_value: string | null;
  new_value: string | null;
  amount: number | null;
  currency: string;
  notes: string | null;
  created_by: string;
  created_at: string;
}

export interface BillingListResponse {
  data: BillingEvent[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface SchoolUsage {
  student_count: number;
  teacher_count: number;
  course_count: number;
  active_enrollment_count: number;
  invoice_count: number;
  revenue_total: number;
  attendance_records: number;
  assignment_count: number;
  storage_doc_count: number;
  max_students: number;
  max_teachers: number;
  student_utilization: number;
  teacher_utilization: number;
}

export interface ChangePlanPayload {
  plan: "starter" | "professional" | "enterprise";
  max_students?: number;
  max_teachers?: number;
  notes?: string;
}

export interface ExtendTrialPayload {
  trial_ends_at: string;
  notes?: string;
}

export interface RecordBillingEventPayload {
  event_type: BillingEventType;
  amount?: number;
  currency?: string;
  notes?: string;
}

// ── Billing / usage hooks ─────────────────────────────────────────────────────

export function useSchoolBilling(schoolId: string, page = 1) {
  return useQuery<BillingListResponse>({
    queryKey: ["saas", "billing", schoolId, page],
    queryFn: async () => {
      const { data } = await apiClient.get<BillingListResponse>(
        `/saas/${schoolId}/billing`,
        { params: { page } },
      );
      return data;
    },
    enabled: !!schoolId,
  });
}

export function useSchoolUsage(schoolId: string) {
  return useQuery<SchoolUsage>({
    queryKey: ["saas", "usage", schoolId],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: SchoolUsage;
      }>(`/saas/${schoolId}/usage`);
      return data.data;
    },
    enabled: !!schoolId,
  });
}

export function useChangePlan() {
  const queryClient = useQueryClient();
  return useMutation<School, Error, { id: string; payload: ChangePlanPayload }>(
    {
      mutationFn: async ({ id, payload }) => {
        const { data } = await apiClient.post<{ status: string; data: School }>(
          `/saas/${id}/plan`,
          payload,
        );
        return data.data;
      },
      onSuccess: (_data, variables) => {
        queryClient.invalidateQueries({ queryKey: ["saas"] });
        queryClient.invalidateQueries({
          queryKey: ["saas", "billing", variables.id],
        });
      },
    },
  );
}

export function useExtendTrial() {
  const queryClient = useQueryClient();
  return useMutation<
    { id: string; trial_ends_at: string },
    Error,
    { id: string; payload: ExtendTrialPayload }
  >({
    mutationFn: async ({ id, payload }) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string; trial_ends_at: string };
      }>(`/saas/${id}/trial`, payload);
      return data.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["saas"] });
      queryClient.invalidateQueries({
        queryKey: ["saas", "billing", variables.id],
      });
    },
  });
}

export function useRecordBillingEvent() {
  const queryClient = useQueryClient();
  return useMutation<
    BillingEvent,
    Error,
    { id: string; payload: RecordBillingEventPayload }
  >({
    mutationFn: async ({ id, payload }) => {
      const { data } = await apiClient.post<{
        status: string;
        data: BillingEvent;
      }>(`/saas/${id}/billing`, payload);
      return data.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["saas", "billing", variables.id],
      });
    },
  });
}
