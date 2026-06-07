import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TeacherMessageDefaultsPreference,
} from "../../../shared/teacher-message-preferences";
import type {
  UserPreferenceResponse,
  UserPreferenceUpdateResponse,
} from "../../../shared/user-preferences";
import apiClient from "../../lib/api-client";

export type {
  TeacherMessageDefaultGeneralPrefs,
  TeacherMessageDefaultReplyPrefs,
  TeacherMessageDefaultSchedulingPrefs,
  TeacherMessageDefaultTimezone,
  TeacherMessageDefaultsPreference,
  TeacherMessageReplyDelay,
} from "../../../shared/teacher-message-preferences";

export const TEACHER_MESSAGE_DEFAULTS_QUERY_KEY = [
  "teacher-message-preferences",
  "message-defaults",
] as const;

export function useTeacherMessageDefaults() {
  return useQuery<TeacherMessageDefaultsPreference>({
    queryKey: TEACHER_MESSAGE_DEFAULTS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<
        UserPreferenceResponse<TeacherMessageDefaultsPreference>
      >("/user-preferences/teacher_message_defaults");

      if (!data.data) {
        throw new Error("Teacher message defaults response was empty");
      }

      return data.data;
    },
  });
}

export function useUpdateTeacherMessageDefaults() {
  const queryClient = useQueryClient();

  return useMutation<
    TeacherMessageDefaultsPreference,
    Error,
    TeacherMessageDefaultsPreference
  >({
    mutationFn: async (payload: TeacherMessageDefaultsPreference) => {
      const { data } = await apiClient.put<
        UserPreferenceUpdateResponse<TeacherMessageDefaultsPreference>
      >("/user-preferences/teacher_message_defaults", {
        preferences: payload,
      });
      return data.data;
    },
    onSuccess: (defaults) => {
      queryClient.setQueryData(TEACHER_MESSAGE_DEFAULTS_QUERY_KEY, defaults);
      queryClient.invalidateQueries({
        queryKey: TEACHER_MESSAGE_DEFAULTS_QUERY_KEY,
      });
    },
  });
}
