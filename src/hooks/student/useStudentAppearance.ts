import { useQuery } from "@tanstack/react-query";
import type {
  AppearanceSettings,
  AppearanceSettingsResponse,
} from "../../../shared/appearance";
import apiClient from "../../lib/api-client";

export type {
  AppearanceSettings,
  AppearanceSettingsResponse,
} from "../../../shared/appearance";

export const STUDENT_APPEARANCE_QUERY_KEY = [
  "student",
  "settings",
  "appearance",
] as const;

export function useStudentAppearanceSettings() {
  return useQuery<AppearanceSettings>({
    queryKey: STUDENT_APPEARANCE_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<AppearanceSettingsResponse>("/settings/appearance");
      return data.data;
    },
    staleTime: 10 * 60 * 1000,
  });
}
