import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TeacherMessageNotificationsPreference,
} from "../../../shared/teacher-message-preferences";
import type {
  UserPreferenceResponse,
  UserPreferenceUpdateResponse,
} from "../../../shared/user-preferences";
import apiClient from "../../lib/api-client";

export type {
  TeacherMessageNotificationChannels,
  TeacherMessageNotificationQuietHours,
  TeacherMessageNotificationRules,
  TeacherMessageNotificationsPreference,
} from "../../../shared/teacher-message-preferences";

export const TEACHER_MESSAGE_NOTIFICATIONS_QUERY_KEY = [
  "teacher-message-preferences",
  "message-notifications",
] as const;

export function useTeacherMessageNotifications() {
  return useQuery<TeacherMessageNotificationsPreference>({
    queryKey: TEACHER_MESSAGE_NOTIFICATIONS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<
        UserPreferenceResponse<TeacherMessageNotificationsPreference>
      >("/user-preferences/teacher_message_notifications");

      if (!data.data) {
        throw new Error("Teacher message notifications response was empty");
      }

      return data.data;
    },
  });
}

export function useUpdateTeacherMessageNotifications() {
  const queryClient = useQueryClient();

  return useMutation<
    TeacherMessageNotificationsPreference,
    Error,
    TeacherMessageNotificationsPreference
  >({
    mutationFn: async (payload: TeacherMessageNotificationsPreference) => {
      const { data } = await apiClient.put<
        UserPreferenceUpdateResponse<TeacherMessageNotificationsPreference>
      >("/user-preferences/teacher_message_notifications", {
        preferences: payload,
      });
      return data.data;
    },
    onSuccess: (preferences) => {
      queryClient.setQueryData(
        TEACHER_MESSAGE_NOTIFICATIONS_QUERY_KEY,
        preferences,
      );
      queryClient.invalidateQueries({
        queryKey: TEACHER_MESSAGE_NOTIFICATIONS_QUERY_KEY,
      });
    },
  });
}
