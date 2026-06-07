import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  StudentNotificationPreferences,
  StudentProfilePreferences,
  StudentProfilePreferencesResponse,
  StudentProfileResponse,
  StudentProfileUpdatePayload,
  StudentProfileUser,
} from "../../../shared/student-profile";
import type {
  UserPreferenceResponse,
  UserPreferenceUpdateResponse,
} from "../../../shared/user-preferences";
import apiClient from "../../lib/api-client";
import { mergeStoredUser } from "../../lib/auth-session";
import type { StoredAuthUser } from "../../lib/auth-routing";

export type {
  StudentNotificationPreferences,
  StudentProfilePreferences,
  StudentProfilePreferencesResponse,
  StudentProfileRecord,
  StudentProfileResponse,
  StudentProfileStatus,
  StudentProfileUpdatePayload,
  StudentProfileUser,
} from "../../../shared/student-profile";

export const STUDENT_PROFILE_QUERY_KEY = ["student-profile"] as const;
export const STUDENT_PROFILE_PREFERENCES_QUERY_KEY = [
  "student-profile",
  "preferences",
] as const;
export const STUDENT_NOTIFICATION_PREFERENCES_QUERY_KEY = [
  "student-profile",
  "notification-preferences",
] as const;

export function buildStudentProfileAuthUserPatch(
  profile: StudentProfileUser,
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

export function syncStudentProfileAuthSession(profile: StudentProfileUser) {
  mergeStoredUser(buildStudentProfileAuthUserPatch(profile));
}

export function useStudentProfile() {
  return useQuery<StudentProfileUser>({
    queryKey: STUDENT_PROFILE_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<StudentProfileResponse>("/student/profile");
      return data.data;
    },
  });
}

export function useUpdateStudentProfile() {
  const queryClient = useQueryClient();

  return useMutation<StudentProfileUser, Error, StudentProfileUpdatePayload>({
    mutationFn: async (payload: StudentProfileUpdatePayload) => {
      const { data } = await apiClient.put<StudentProfileResponse>(
        "/student/profile",
        payload,
      );
      return data.data;
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(STUDENT_PROFILE_QUERY_KEY, profile);
      syncStudentProfileAuthSession(profile);
      queryClient.invalidateQueries({ queryKey: STUDENT_PROFILE_QUERY_KEY });
    },
  });
}

export function useStudentProfilePreferences() {
  return useQuery<StudentProfilePreferences>({
    queryKey: STUDENT_PROFILE_PREFERENCES_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<StudentProfilePreferencesResponse>(
          "/student/profile/preferences",
        );
      return data.data;
    },
  });
}

export function useUpdateStudentProfilePreferences() {
  const queryClient = useQueryClient();

  return useMutation<
    StudentProfilePreferences,
    Error,
    StudentProfilePreferences
  >({
    mutationFn: async (payload: StudentProfilePreferences) => {
      const { data } =
        await apiClient.put<StudentProfilePreferencesResponse>(
          "/student/profile/preferences",
          payload,
        );
      return data.data;
    },
    onSuccess: (preferences) => {
      queryClient.setQueryData(
        STUDENT_PROFILE_PREFERENCES_QUERY_KEY,
        preferences,
      );
      queryClient.invalidateQueries({
        queryKey: STUDENT_PROFILE_PREFERENCES_QUERY_KEY,
      });
    },
  });
}

export function useStudentNotificationPreferences() {
  return useQuery<StudentNotificationPreferences>({
    queryKey: STUDENT_NOTIFICATION_PREFERENCES_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<
        UserPreferenceResponse<StudentNotificationPreferences>
      >("/user-preferences/student_notifications");

      if (!data.data) {
        throw new Error("Student notification preferences response was empty");
      }

      return data.data;
    },
  });
}

export function useUpdateStudentNotificationPreferences() {
  const queryClient = useQueryClient();

  return useMutation<
    StudentNotificationPreferences,
    Error,
    StudentNotificationPreferences
  >({
    mutationFn: async (payload: StudentNotificationPreferences) => {
      const { data } = await apiClient.put<
        UserPreferenceUpdateResponse<StudentNotificationPreferences>
      >("/user-preferences/student_notifications", {
        preferences: payload,
      });
      return data.data;
    },
    onSuccess: (preferences) => {
      queryClient.setQueryData(
        STUDENT_NOTIFICATION_PREFERENCES_QUERY_KEY,
        preferences,
      );
      queryClient.invalidateQueries({
        queryKey: STUDENT_NOTIFICATION_PREFERENCES_QUERY_KEY,
      });
    },
  });
}
