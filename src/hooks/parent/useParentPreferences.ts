import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ParentNotificationPreferences,
  ParentPreferences,
} from "../../../shared/parent-preferences";
import {
  parentNotificationPreferenceDefaults,
  parentPreferenceDefaults,
} from "../../../shared/parent-preferences";
import type {
  UserPreferenceResponse,
  UserPreferenceUpdateResponse,
} from "../../../shared/user-preferences";
import apiClient from "../../lib/api-client";

export type {
  ParentNotificationPreferences,
  ParentPreferences,
} from "../../../shared/parent-preferences";

export const PARENT_PREFERENCES_QUERY_KEY = [
  "parent",
  "preferences",
] as const;
export const PARENT_NOTIFICATION_PREFERENCES_QUERY_KEY = [
  "parent",
  "notification-preferences",
] as const;

export function useParentPreferences() {
  return useQuery<ParentPreferences>({
    queryKey: PARENT_PREFERENCES_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<UserPreferenceResponse<ParentPreferences>>(
          "/user-preferences/parent_preferences",
        );

      return data.data ?? { ...parentPreferenceDefaults };
    },
  });
}

export function useUpdateParentPreferences() {
  const queryClient = useQueryClient();

  return useMutation<ParentPreferences, Error, ParentPreferences>({
    mutationFn: async (preferences: ParentPreferences) => {
      const { data } = await apiClient.put<
        UserPreferenceUpdateResponse<ParentPreferences>
      >("/user-preferences/parent_preferences", {
        preferences,
      });

      return data.data;
    },
    onSuccess: (preferences) => {
      queryClient.setQueryData(PARENT_PREFERENCES_QUERY_KEY, preferences);
      queryClient.invalidateQueries({
        queryKey: PARENT_PREFERENCES_QUERY_KEY,
      });
    },
  });
}

export function useParentNotificationPreferences() {
  return useQuery<ParentNotificationPreferences>({
    queryKey: PARENT_NOTIFICATION_PREFERENCES_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<
        UserPreferenceResponse<ParentNotificationPreferences>
      >("/user-preferences/parent_notifications");

      return data.data ?? { ...parentNotificationPreferenceDefaults };
    },
  });
}

export function useUpdateParentNotificationPreferences() {
  const queryClient = useQueryClient();

  return useMutation<
    ParentNotificationPreferences,
    Error,
    ParentNotificationPreferences
  >({
    mutationFn: async (preferences: ParentNotificationPreferences) => {
      const { data } = await apiClient.put<
        UserPreferenceUpdateResponse<ParentNotificationPreferences>
      >("/user-preferences/parent_notifications", {
        preferences,
      });

      return data.data;
    },
    onSuccess: (preferences) => {
      queryClient.setQueryData(
        PARENT_NOTIFICATION_PREFERENCES_QUERY_KEY,
        preferences,
      );
      queryClient.invalidateQueries({
        queryKey: PARENT_NOTIFICATION_PREFERENCES_QUERY_KEY,
      });
    },
  });
}
