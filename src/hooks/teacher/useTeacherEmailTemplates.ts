import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TeacherEmailTemplatesPreference,
} from "../../../shared/teacher-message-preferences";
import type {
  UserPreferenceResponse,
  UserPreferenceUpdateResponse,
} from "../../../shared/user-preferences";
import apiClient from "../../lib/api-client";

export type {
  TeacherEmailTemplate,
  TeacherEmailTemplateVariable,
  TeacherEmailTemplatesPreference,
} from "../../../shared/teacher-message-preferences";

export const TEACHER_EMAIL_TEMPLATES_QUERY_KEY = [
  "teacher-message-preferences",
  "email-templates",
] as const;

export function useTeacherEmailTemplates() {
  return useQuery<TeacherEmailTemplatesPreference>({
    queryKey: TEACHER_EMAIL_TEMPLATES_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<
        UserPreferenceResponse<TeacherEmailTemplatesPreference>
      >("/user-preferences/teacher_email_templates");

      if (!data.data) {
        throw new Error("Teacher email templates response was empty");
      }

      return data.data;
    },
  });
}

export function useUpdateTeacherEmailTemplates() {
  const queryClient = useQueryClient();

  return useMutation<
    TeacherEmailTemplatesPreference,
    Error,
    TeacherEmailTemplatesPreference
  >({
    mutationFn: async (payload: TeacherEmailTemplatesPreference) => {
      const { data } = await apiClient.put<
        UserPreferenceUpdateResponse<TeacherEmailTemplatesPreference>
      >("/user-preferences/teacher_email_templates", {
        preferences: payload,
      });
      return data.data;
    },
    onSuccess: (templates) => {
      queryClient.setQueryData(TEACHER_EMAIL_TEMPLATES_QUERY_KEY, templates);
      queryClient.invalidateQueries({
        queryKey: TEACHER_EMAIL_TEMPLATES_QUERY_KEY,
      });
    },
  });
}
