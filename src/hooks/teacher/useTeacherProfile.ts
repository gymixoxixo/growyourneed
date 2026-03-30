import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import apiClient from "../../lib/api-client";

export interface TeacherProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  school_id: string;
  avatar?: string | null;
  phone?: string | null;
  subject?: string | null;
  bio?: string | null;
}

export interface UpdateTeacherProfilePayload {
  name?: string;
  phone?: string;
  bio?: string;
  subject?: string;
  avatar?: string;
}

export interface TeacherPreferences {
  language: string;
  theme: "light" | "dark" | "system";
  emailNotifications: boolean;
  pushNotifications: boolean;
  gradeAlerts: boolean;
  attendanceAlerts: boolean;
}

const PREFS_KEY = "teacher_preferences";

const DEFAULT_PREFERENCES: TeacherPreferences = {
  language: "en",
  theme: "system",
  emailNotifications: true,
  pushNotifications: true,
  gradeAlerts: true,
  attendanceAlerts: true,
};

function getStoredProfile(): TeacherProfile | null {
  try {
    const raw = localStorage.getItem("user");
    if (!raw) return null;
    return JSON.parse(raw) as TeacherProfile;
  } catch {
    return null;
  }
}

function getStoredPreferences(): TeacherPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    return {
      ...DEFAULT_PREFERENCES,
      ...(JSON.parse(raw) as Partial<TeacherPreferences>),
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function useTeacherProfile() {
  const localProfile = getStoredProfile();
  return useQuery<TeacherProfile>({
    queryKey: ["teacher-profile", localProfile?.id],
    queryFn: async () => {
      if (!localProfile?.id) throw new Error("No authenticated teacher found");
      const { data } = await apiClient.get(`/teacher/profile`);
      return data.data as TeacherProfile;
    },
    enabled: !!localProfile?.id,
    // Seed from localStorage while remote fetch completes
    placeholderData: localProfile ?? undefined,
  });
}

export function useUpdateTeacherProfile() {
  const qc = useQueryClient();
  const localProfile = getStoredProfile();
  return useMutation({
    mutationFn: async (payload: UpdateTeacherProfilePayload) => {
      if (!localProfile?.id) throw new Error("No authenticated teacher found");
      const { data } = await apiClient.put(`/teacher/profile`, payload);
      return data.data as TeacherProfile;
    },
    onSuccess: (updated) => {
      // Update localStorage to keep client-side state in sync
      const current = getStoredProfile();
      if (current) {
        localStorage.setItem(
          "user",
          JSON.stringify({ ...current, ...updated }),
        );
      }
      qc.invalidateQueries({ queryKey: ["teacher-profile"] });
    },
  });
}

export function useTeacherPreferences() {
  return useQuery<TeacherPreferences>({
    queryKey: ["teacher-preferences"],
    queryFn: () => getStoredPreferences(),
    staleTime: Infinity, // preferences are local-only, treat as always fresh
  });
}

export function useSaveTeacherPreferences() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (prefs: Partial<TeacherPreferences>) => {
      const current = getStoredPreferences();
      const merged: TeacherPreferences = { ...current, ...prefs };
      localStorage.setItem(PREFS_KEY, JSON.stringify(merged));
      return merged;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["teacher-preferences"] });
      toast.success("Preferences saved");
    },
  });
}
