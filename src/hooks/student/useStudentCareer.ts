import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  StudentCareerGoal,
  StudentCareerGoalCreatePayload,
  StudentCareerGoalEmptyResponse,
  StudentCareerGoalListResponse,
  StudentCareerGoalMutationResponse,
  StudentCareerGoalResponse,
  StudentCareerGoalUpdatePayload,
} from "../../../shared/student-career";
import apiClient from "../../lib/api-client";

export const STUDENT_CAREER_QUERY_KEY = ["student-career-goals"] as const;

export type {
  StudentCareerGoal,
  StudentCareerGoalCreatePayload,
  StudentCareerGoalEmptyResponse,
  StudentCareerGoalListResponse,
  StudentCareerGoalMutationResponse,
  StudentCareerGoalResponse,
  StudentCareerStatus,
  StudentCareerGoalUpdatePayload,
} from "../../../shared/student-career";

export interface StudentCareerGoalUpdateMutationPayload
  extends StudentCareerGoalUpdatePayload {
  id: string;
}

function compareStudentCareerGoals(
  left: StudentCareerGoal,
  right: StudentCareerGoal,
) {
  return right.created_at.localeCompare(left.created_at);
}

function upsertStudentCareerGoal(
  currentGoals: StudentCareerGoal[] = [],
  goal: StudentCareerGoal,
) {
  return [
    goal,
    ...currentGoals.filter((currentGoal) => currentGoal.id !== goal.id),
  ].sort(compareStudentCareerGoals);
}

function removeStudentCareerGoal(
  currentGoals: StudentCareerGoal[] = [],
  goalId: string,
) {
  return currentGoals.filter((goal) => goal.id !== goalId);
}

export function useStudentCareerGoals() {
  return useQuery<StudentCareerGoal[]>({
    queryKey: STUDENT_CAREER_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<StudentCareerGoalListResponse>(
          "/student/career",
        );
      return data.data;
    },
  });
}

export function useCreateStudentCareerGoal() {
  const queryClient = useQueryClient();
  return useMutation<
    StudentCareerGoal,
    Error,
    StudentCareerGoalCreatePayload
  >({
    mutationFn: async (payload) => {
      const { data } =
        await apiClient.post<StudentCareerGoalMutationResponse>(
          "/student/career",
          payload,
        );
      return data.data;
    },
    onSuccess: (createdGoal) => {
      queryClient.setQueryData<StudentCareerGoal[]>(
        STUDENT_CAREER_QUERY_KEY,
        (currentGoals) => upsertStudentCareerGoal(currentGoals, createdGoal),
      );
      queryClient.invalidateQueries({ queryKey: STUDENT_CAREER_QUERY_KEY });
    },
  });
}

export function useUpdateStudentCareerGoal() {
  const queryClient = useQueryClient();
  return useMutation<
    StudentCareerGoal,
    Error,
    StudentCareerGoalUpdateMutationPayload
  >({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<StudentCareerGoalResponse>(
        `/student/career/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: (updatedGoal) => {
      queryClient.setQueryData<StudentCareerGoal[]>(
        STUDENT_CAREER_QUERY_KEY,
        (currentGoals) => upsertStudentCareerGoal(currentGoals, updatedGoal),
      );
      queryClient.invalidateQueries({ queryKey: STUDENT_CAREER_QUERY_KEY });
    },
  });
}

export function useDeleteStudentCareerGoal() {
  const queryClient = useQueryClient();
  return useMutation<StudentCareerGoalEmptyResponse, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<StudentCareerGoalEmptyResponse>(
        `/student/career/${id}`,
      );
      return data;
    },
    onSuccess: (_response, id) => {
      queryClient.setQueryData<StudentCareerGoal[]>(
        STUDENT_CAREER_QUERY_KEY,
        (currentGoals) => removeStudentCareerGoal(currentGoals, id),
      );
      queryClient.invalidateQueries({ queryKey: STUDENT_CAREER_QUERY_KEY });
    },
  });
}
