import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TeacherLegalTemplatesPreference,
} from "../../../shared/teacher-message-preferences";
import type {
  UserPreferenceResponse,
  UserPreferenceUpdateResponse,
} from "../../../shared/user-preferences";
import apiClient from "../../lib/api-client";

export type {
  TeacherLegalTemplate,
  TeacherLegalTemplateCategory,
  TeacherLegalTemplatesPreference,
} from "../../../shared/teacher-message-preferences";

export const TEACHER_LEGAL_TEMPLATES_QUERY_KEY = [
  "teacher-message-preferences",
  "legal-templates",
] as const;

export function useTeacherLegalTemplates() {
  return useQuery<TeacherLegalTemplatesPreference>({
    queryKey: TEACHER_LEGAL_TEMPLATES_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<
        UserPreferenceResponse<TeacherLegalTemplatesPreference>
      >("/user-preferences/teacher_legal_templates");

      if (!data.data) {
        throw new Error("Teacher legal templates response was empty");
      }

      return data.data;
    },
  });
}

export function useUpdateTeacherLegalTemplates() {
  const queryClient = useQueryClient();

  return useMutation<
    TeacherLegalTemplatesPreference,
    Error,
    TeacherLegalTemplatesPreference
  >({
    mutationFn: async (payload: TeacherLegalTemplatesPreference) => {
      const { data } = await apiClient.put<
        UserPreferenceUpdateResponse<TeacherLegalTemplatesPreference>
      >("/user-preferences/teacher_legal_templates", {
        preferences: payload,
      });
      return data.data;
    },
    onSuccess: (templates) => {
      queryClient.setQueryData(TEACHER_LEGAL_TEMPLATES_QUERY_KEY, templates);
      queryClient.invalidateQueries({
        queryKey: TEACHER_LEGAL_TEMPLATES_QUERY_KEY,
      });
    },
  });
}
