import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TeacherNotificationPreferences,
  TeacherProfile,
  TeacherProfilePreferences,
  TeacherProfileResponse,
  UpdateTeacherProfilePayload,
} from "../../../shared/teacher-profile";
import type {
  UserPreferenceResponse,
  UserPreferenceUpdateResponse,
} from "../../../shared/user-preferences";
import apiClient from "../../lib/api-client";
import { mergeStoredUser, readStoredUser } from "../../lib/auth-session";
import type { StoredAuthUser } from "../../lib/auth-routing";

export type {
  TeacherNotificationPreferences,
  TeacherProfile,
  TeacherProfilePreferences,
  TeacherProfileResponse,
  UpdateTeacherProfilePayload,
} from "../../../shared/teacher-profile";

export const TEACHER_PROFILE_QUERY_KEY = ["teacher-profile"] as const;
export const TEACHER_PROFILE_PREFERENCES_QUERY_KEY = [
  "teacher-profile",
  "preferences",
] as const;
export const TEACHER_NOTIFICATION_PREFERENCES_QUERY_KEY = [
  "teacher-profile",
  "notification-preferences",
] as const;

function getStoredTeacherProfile(): TeacherProfile | undefined {
  const stored = readStoredUser();

  if (stored.role !== "teacher" || !stored.id || !stored.school_id) {
    return undefined;
  }

  return {
    id: stored.id,
    name: stored.name ?? "Teacher",
    email: stored.email ?? "",
    role: "teacher",
    school_id: stored.school_id,
    avatar_url: stored.avatar_url ?? null,
    phone: null,
    created_at: "",
    updated_at: "",
  };
}

export function buildTeacherProfileAuthUserPatch(
  profile: TeacherProfile,
): Partial<StoredAuthUser> {
  return {
    id: profile.id,
    name: profile.name,
    email: profile.email,
    role: profile.role,
    school_id: profile.school_id,
    avatar_url: profile.avatar_url,
  };
}

export function syncTeacherProfileAuthSession(profile: TeacherProfile) {
  mergeStoredUser(buildTeacherProfileAuthUserPatch(profile));
}

export function useTeacherProfile() {
  const localProfile = getStoredTeacherProfile();

  return useQuery<TeacherProfile>({
    queryKey: TEACHER_PROFILE_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<TeacherProfileResponse>("/teacher/profile");
      return data.data;
    },
    placeholderData: localProfile,
  });
}

export function useUpdateTeacherProfile() {
  const queryClient = useQueryClient();

  return useMutation<TeacherProfile, Error, UpdateTeacherProfilePayload>({
    mutationFn: async (payload: UpdateTeacherProfilePayload) => {
      const { data } = await apiClient.put<TeacherProfileResponse>(
        "/teacher/profile",
        payload,
      );
      return data.data;
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(TEACHER_PROFILE_QUERY_KEY, profile);
      syncTeacherProfileAuthSession(profile);
      queryClient.invalidateQueries({ queryKey: TEACHER_PROFILE_QUERY_KEY });
    },
  });
}

export function useTeacherProfilePreferences() {
  return useQuery<TeacherProfilePreferences>({
    queryKey: TEACHER_PROFILE_PREFERENCES_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<UserPreferenceResponse<TeacherProfilePreferences>>(
          "/user-preferences/teacher_preferences",
        );

      if (!data.data) {
        throw new Error("Teacher preferences response was empty");
      }

      return data.data;
    },
  });
}

export function useUpdateTeacherProfilePreferences() {
  const queryClient = useQueryClient();

  return useMutation<
    TeacherProfilePreferences,
    Error,
    TeacherProfilePreferences
  >({
    mutationFn: async (payload: TeacherProfilePreferences) => {
      const { data } = await apiClient.put<
        UserPreferenceUpdateResponse<TeacherProfilePreferences>
      >("/user-preferences/teacher_preferences", {
        preferences: payload,
      });
      return data.data;
    },
    onSuccess: (preferences) => {
      queryClient.setQueryData(
        TEACHER_PROFILE_PREFERENCES_QUERY_KEY,
        preferences,
      );
      queryClient.invalidateQueries({
        queryKey: TEACHER_PROFILE_PREFERENCES_QUERY_KEY,
      });
    },
  });
}

export function useTeacherNotificationPreferences() {
  return useQuery<TeacherNotificationPreferences>({
    queryKey: TEACHER_NOTIFICATION_PREFERENCES_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<
        UserPreferenceResponse<TeacherNotificationPreferences>
      >("/user-preferences/teacher_notifications");

      if (!data.data) {
        throw new Error("Teacher notification preferences response was empty");
      }

      return data.data;
    },
  });
}

export function useUpdateTeacherNotificationPreferences() {
  const queryClient = useQueryClient();

  return useMutation<
    TeacherNotificationPreferences,
    Error,
    TeacherNotificationPreferences
  >({
    mutationFn: async (payload: TeacherNotificationPreferences) => {
      const { data } = await apiClient.put<
        UserPreferenceUpdateResponse<TeacherNotificationPreferences>
      >("/user-preferences/teacher_notifications", {
        preferences: payload,
      });
      return data.data;
    },
    onSuccess: (preferences) => {
      queryClient.setQueryData(
        TEACHER_NOTIFICATION_PREFERENCES_QUERY_KEY,
        preferences,
      );
      queryClient.invalidateQueries({
        queryKey: TEACHER_NOTIFICATION_PREFERENCES_QUERY_KEY,
      });
    },
  });
}

export function useTeacherPreferences() {
  return useTeacherProfilePreferences();
}

export function useSaveTeacherPreferences() {
  return useUpdateTeacherProfilePreferences();
}
