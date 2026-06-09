import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TeacherAiPreferences } from "../../../shared/teacher-ai-preferences";
import type {
  UserPreferenceResponse,
  UserPreferenceUpdateResponse,
} from "../../../shared/user-preferences";
import apiClient from "../../lib/api-client";

export type {
  TeacherAiPreferenceHistoryRetention,
  TeacherAiPreferenceLanguage,
  TeacherAiPreferences,
  TeacherAiPreferenceTone,
} from "../../../shared/teacher-ai-preferences";

export const TEACHER_AI_PREFERENCES_QUERY_KEY = ["teacher-ai-preferences"] as const;

export function useTeacherAiPreferences() {
  return useQuery<TeacherAiPreferences>({
    queryKey: TEACHER_AI_PREFERENCES_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<UserPreferenceResponse<TeacherAiPreferences>>(
        "/user-preferences/teacher_ai_preferences",
      );

      if (!data.data) {
        throw new Error("Teacher AI preferences response was empty");
      }

      return data.data;
    },
  });
}

export function useUpdateTeacherAiPreferences() {
  const queryClient = useQueryClient();

  return useMutation<TeacherAiPreferences, Error, TeacherAiPreferences>({
    mutationFn: async (payload: TeacherAiPreferences) => {
      const { data } = await apiClient.put<UserPreferenceUpdateResponse<TeacherAiPreferences>>(
        "/user-preferences/teacher_ai_preferences",
        {
          preferences: payload,
        },
      );
      return data.data;
    },
    onSuccess: (preferences) => {
      queryClient.setQueryData(TEACHER_AI_PREFERENCES_QUERY_KEY, preferences);
      queryClient.invalidateQueries({
        queryKey: TEACHER_AI_PREFERENCES_QUERY_KEY,
      });
    },
  });
}
