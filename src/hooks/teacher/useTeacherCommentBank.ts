import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TeacherCommentBankPreference,
} from "../../../shared/teacher-message-preferences";
import type {
  UserPreferenceResponse,
  UserPreferenceUpdateResponse,
} from "../../../shared/user-preferences";
import apiClient from "../../lib/api-client";

export type {
  TeacherCommentBankCategory,
  TeacherCommentBankEntry,
  TeacherCommentBankPreference,
} from "../../../shared/teacher-message-preferences";

export const TEACHER_COMMENT_BANK_QUERY_KEY = [
  "teacher-message-preferences",
  "comment-bank",
] as const;

export function useTeacherCommentBank() {
  return useQuery<TeacherCommentBankPreference>({
    queryKey: TEACHER_COMMENT_BANK_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<
        UserPreferenceResponse<TeacherCommentBankPreference>
      >("/user-preferences/teacher_comment_bank");

      if (!data.data) {
        throw new Error("Teacher comment bank response was empty");
      }

      return data.data;
    },
  });
}

export function useUpdateTeacherCommentBank() {
  const queryClient = useQueryClient();

  return useMutation<
    TeacherCommentBankPreference,
    Error,
    TeacherCommentBankPreference
  >({
    mutationFn: async (payload: TeacherCommentBankPreference) => {
      const { data } = await apiClient.put<
        UserPreferenceUpdateResponse<TeacherCommentBankPreference>
      >("/user-preferences/teacher_comment_bank", {
        preferences: payload,
      });
      return data.data;
    },
    onSuccess: (commentBank) => {
      queryClient.setQueryData(TEACHER_COMMENT_BANK_QUERY_KEY, commentBank);
      queryClient.invalidateQueries({
        queryKey: TEACHER_COMMENT_BANK_QUERY_KEY,
      });
    },
  });
}
