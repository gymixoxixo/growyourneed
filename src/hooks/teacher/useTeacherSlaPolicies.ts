import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TeacherSlaPoliciesPreference,
} from "../../../shared/teacher-message-preferences";
import type {
  UserPreferenceResponse,
  UserPreferenceUpdateResponse,
} from "../../../shared/user-preferences";
import apiClient from "../../lib/api-client";

export type {
  TeacherSlaEscalationRules,
  TeacherSlaPoliciesPreference,
  TeacherSlaPolicy,
  TeacherSlaPolicyPriority,
  TeacherSlaPolicyResponseTime,
} from "../../../shared/teacher-message-preferences";

export const TEACHER_SLA_POLICIES_QUERY_KEY = [
  "teacher-message-preferences",
  "sla-policies",
] as const;

export function useTeacherSlaPolicies() {
  return useQuery<TeacherSlaPoliciesPreference>({
    queryKey: TEACHER_SLA_POLICIES_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<
        UserPreferenceResponse<TeacherSlaPoliciesPreference>
      >("/user-preferences/teacher_sla_policies");

      if (!data.data) {
        throw new Error("Teacher SLA policies response was empty");
      }

      return data.data;
    },
  });
}

export function useUpdateTeacherSlaPolicies() {
  const queryClient = useQueryClient();

  return useMutation<
    TeacherSlaPoliciesPreference,
    Error,
    TeacherSlaPoliciesPreference
  >({
    mutationFn: async (payload: TeacherSlaPoliciesPreference) => {
      const { data } = await apiClient.put<
        UserPreferenceUpdateResponse<TeacherSlaPoliciesPreference>
      >("/user-preferences/teacher_sla_policies", {
        preferences: payload,
      });
      return data.data;
    },
    onSuccess: (preferences) => {
      queryClient.setQueryData(TEACHER_SLA_POLICIES_QUERY_KEY, preferences);
      queryClient.invalidateQueries({
        queryKey: TEACHER_SLA_POLICIES_QUERY_KEY,
      });
    },
  });
}
