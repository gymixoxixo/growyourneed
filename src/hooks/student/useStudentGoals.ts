import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  StudentGoal,
  StudentGoalCreatePayload,
  StudentGoalEmptyResponse,
  StudentGoalListResponse,
  StudentGoalMutationResponse,
  StudentGoalResponse,
  StudentGoalUpdatePayload,
} from "../../../shared/student-goals";
import apiClient from "../../lib/api-client";

export const STUDENT_GOALS_QUERY_KEY = ["student-goals"] as const;

export type {
  StudentGoal,
  StudentGoalCreatePayload,
  StudentGoalEmptyResponse,
  StudentGoalListResponse,
  StudentGoalMutationResponse,
  StudentGoalResponse,
  StudentGoalStatus,
  StudentGoalUpdatePayload,
} from "../../../shared/student-goals";

export interface StudentGoalUpdateMutationPayload
  extends StudentGoalUpdatePayload {
  id: string;
}

function compareStudentGoals(left: StudentGoal, right: StudentGoal) {
  if (left.status !== right.status) {
    return left.status.localeCompare(right.status);
  }

  return right.created_at.localeCompare(left.created_at);
}

function upsertStudentGoal(
  currentGoals: StudentGoal[] = [],
  goal: StudentGoal,
) {
  return [
    goal,
    ...currentGoals.filter((currentGoal) => currentGoal.id !== goal.id),
  ].sort(compareStudentGoals);
}

function removeStudentGoal(currentGoals: StudentGoal[] = [], goalId: string) {
  return currentGoals.filter((goal) => goal.id !== goalId);
}

export function useStudentGoals() {
  return useQuery<StudentGoal[]>({
    queryKey: STUDENT_GOALS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<StudentGoalListResponse>("/student/goals");
      return data.data;
    },
  });
}

export function useCreateStudentGoal() {
  const queryClient = useQueryClient();
  return useMutation<StudentGoal, Error, StudentGoalCreatePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<StudentGoalMutationResponse>(
        "/student/goals",
        payload,
      );
      return data.data;
    },
    onSuccess: (createdGoal) => {
      queryClient.setQueryData<StudentGoal[]>(
        STUDENT_GOALS_QUERY_KEY,
        (currentGoals) => upsertStudentGoal(currentGoals, createdGoal),
      );
      queryClient.invalidateQueries({ queryKey: STUDENT_GOALS_QUERY_KEY });
    },
  });
}

export function useUpdateStudentGoal() {
  const queryClient = useQueryClient();
  return useMutation<StudentGoal, Error, StudentGoalUpdateMutationPayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<StudentGoalResponse>(
        `/student/goals/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: (updatedGoal) => {
      queryClient.setQueryData<StudentGoal[]>(
        STUDENT_GOALS_QUERY_KEY,
        (currentGoals) => upsertStudentGoal(currentGoals, updatedGoal),
      );
      queryClient.invalidateQueries({ queryKey: STUDENT_GOALS_QUERY_KEY });
    },
  });
}

export function useDeleteStudentGoal() {
  const queryClient = useQueryClient();
  return useMutation<StudentGoalEmptyResponse, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<StudentGoalEmptyResponse>(
        `/student/goals/${id}`,
      );
      return data;
    },
    onSuccess: (_response, id) => {
      queryClient.setQueryData<StudentGoal[]>(
        STUDENT_GOALS_QUERY_KEY,
        (currentGoals) => removeStudentGoal(currentGoals, id),
      );
      queryClient.invalidateQueries({ queryKey: STUDENT_GOALS_QUERY_KEY });
    },
  });
}
