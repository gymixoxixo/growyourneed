import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TeacherMessagesAppearancePreference,
} from "../../../shared/teacher-message-preferences";
import type {
  UserPreferenceResponse,
  UserPreferenceUpdateResponse,
} from "../../../shared/user-preferences";
import apiClient from "../../lib/api-client";

export type {
  TeacherMessagesAppearanceDensity,
  TeacherMessagesAppearanceFontSize,
  TeacherMessagesAppearanceLayoutPrefs,
  TeacherMessagesAppearancePreference,
  TeacherMessagesAppearancePreviewMode,
  TeacherMessagesAppearanceSignaturePrefs,
  TeacherMessagesAppearanceSortOrder,
  TeacherMessagesAppearanceThemePrefs,
} from "../../../shared/teacher-message-preferences";

export const TEACHER_MESSAGES_APPEARANCE_QUERY_KEY = [
  "teacher-message-preferences",
  "messages-appearance",
] as const;

export function useTeacherMessagesAppearance() {
  return useQuery<TeacherMessagesAppearancePreference>({
    queryKey: TEACHER_MESSAGES_APPEARANCE_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<
        UserPreferenceResponse<TeacherMessagesAppearancePreference>
      >("/user-preferences/teacher_messages_appearance");

      if (!data.data) {
        throw new Error("Teacher messages appearance response was empty");
      }

      return data.data;
    },
  });
}

export function useUpdateTeacherMessagesAppearance() {
  const queryClient = useQueryClient();

  return useMutation<
    TeacherMessagesAppearancePreference,
    Error,
    TeacherMessagesAppearancePreference
  >({
    mutationFn: async (payload: TeacherMessagesAppearancePreference) => {
      const { data } = await apiClient.put<
        UserPreferenceUpdateResponse<TeacherMessagesAppearancePreference>
      >("/user-preferences/teacher_messages_appearance", {
        preferences: payload,
      });
      return data.data;
    },
    onSuccess: (appearance) => {
      queryClient.setQueryData(
        TEACHER_MESSAGES_APPEARANCE_QUERY_KEY,
        appearance,
      );
      queryClient.invalidateQueries({
        queryKey: TEACHER_MESSAGES_APPEARANCE_QUERY_KEY,
      });
    },
  });
}
