import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import type {
  AdminExam,
  AdminExamAttendee,
  AdminExamAttendeeListResponse,
  AdminExamCreatePayload,
  AdminExamDeleteResponse,
  AdminExamFilters,
  AdminExamListResponse,
  AdminExamResponse,
  AdminExamResult,
  AdminExamResultCreatePayload,
  AdminExamResultListResponse,
  AdminExamResultPublishStatus,
  AdminExamResultResponse,
  AdminExamResultUpdatePayload,
  AdminExamUpdatePayload,
} from "../../../shared/admin-exams";
import apiClient from "../../lib/api-client";

export type ExamResultPublishStatus = AdminExamResultPublishStatus;
export type Exam = AdminExam;
export type ExamResult = AdminExamResult;
export type ExamAttendee = AdminExamAttendee;
export type ExamFilters = AdminExamFilters;
export type CreateExamPayload = AdminExamCreatePayload;
export type UpdateExamPayload = AdminExamUpdatePayload;
export type CreateExamResultPayload = AdminExamResultCreatePayload;
export type UpdateExamResultPayload = AdminExamResultUpdatePayload;

const adminExamKeys = {
  all: ["exams"] as const,
  list: (filters?: ExamFilters) =>
    [...adminExamKeys.all, "list", filters ?? {}] as const,
  detail: (id: string) => [...adminExamKeys.all, "detail", id] as const,
  attendees: (examId: string) => ["exam-attendees", examId] as const,
  resultsAll: ["exam-results"] as const,
  results: (examId: string) =>
    [...adminExamKeys.resultsAll, examId] as const,
};

function buildExamParams(filters?: ExamFilters): ExamFilters | undefined {
  if (!filters) return undefined;
  return {
    ...(filters.course_id ? { course_id: filters.course_id } : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.exam_type ? { exam_type: filters.exam_type } : {}),
  };
}

export function useExams(filters?: ExamFilters): UseQueryResult<Exam[]> {
  return useQuery<Exam[]>({
    queryKey: adminExamKeys.list(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminExamListResponse>("/exams", {
        params: buildExamParams(filters),
      });
      return data.data;
    },
  });
}

export function useExam(id: string): UseQueryResult<Exam> {
  return useQuery<Exam>({
    queryKey: adminExamKeys.detail(id),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminExamResponse>(`/exams/${id}`);
      return data.data;
    },
    enabled: Boolean(id),
  });
}

export function useCreateExam(): UseMutationResult<
  Exam,
  Error,
  CreateExamPayload
> {
  const queryClient = useQueryClient();
  return useMutation<Exam, Error, CreateExamPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminExamResponse>(
        "/exams",
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminExamKeys.all });
    },
  });
}

export function useUpdateExam(): UseMutationResult<
  Exam,
  Error,
  UpdateExamPayload
> {
  const queryClient = useQueryClient();
  return useMutation<Exam, Error, UpdateExamPayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<AdminExamResponse>(
        `/exams/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: adminExamKeys.all });
      queryClient.invalidateQueries({
        queryKey: adminExamKeys.detail(variables.id),
      });
    },
  });
}

export function useDeleteExam(): UseMutationResult<{ id: string }, Error, string> {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, Error, string>({
    mutationFn: async (id) => {
      const { data } =
        await apiClient.delete<AdminExamDeleteResponse>(`/exams/${id}`);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminExamKeys.all });
    },
  });
}

export function useExamResults(
  examId: string,
): UseQueryResult<ExamResult[]> {
  return useQuery<ExamResult[]>({
    queryKey: adminExamKeys.results(examId),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminExamResultListResponse>(
        `/exams/${examId}/results`,
      );
      return data.data;
    },
    enabled: Boolean(examId),
  });
}

export function useExamAttendees(
  examId: string,
): UseQueryResult<ExamAttendee[]> {
  return useQuery<ExamAttendee[]>({
    queryKey: adminExamKeys.attendees(examId),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminExamAttendeeListResponse>(
        `/exams/${examId}/attendees`,
      );
      return data.data;
    },
    enabled: Boolean(examId),
  });
}

export function useCreateExamResult(
  examId: string,
): UseMutationResult<ExamResult, Error, CreateExamResultPayload> {
  const queryClient = useQueryClient();
  return useMutation<ExamResult, Error, CreateExamResultPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminExamResultResponse>(
        `/exams/${examId}/results`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: adminExamKeys.results(examId),
      });
    },
  });
}

export function useUpdateExamResult(): UseMutationResult<
  ExamResult,
  Error,
  UpdateExamResultPayload
> {
  const queryClient = useQueryClient();
  return useMutation<ExamResult, Error, UpdateExamResultPayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<AdminExamResultResponse>(
        `/exams/results/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminExamKeys.resultsAll });
    },
  });
}

export function usePublishExamResult(): UseMutationResult<
  ExamResult,
  Error,
  { id: string; examId: string }
> {
  const queryClient = useQueryClient();
  return useMutation<ExamResult, Error, { id: string; examId: string }>({
    mutationFn: async ({ id }) => {
      const { data } = await apiClient.patch<AdminExamResultResponse>(
        `/exams/results/${id}/publish`,
      );
      return data.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: adminExamKeys.results(variables.examId),
      });
    },
  });
}

export function useWithholdExamResult(): UseMutationResult<
  ExamResult,
  Error,
  { id: string; examId: string }
> {
  const queryClient = useQueryClient();
  return useMutation<ExamResult, Error, { id: string; examId: string }>({
    mutationFn: async ({ id }) => {
      const { data } = await apiClient.patch<AdminExamResultResponse>(
        `/exams/results/${id}/withhold`,
      );
      return data.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: adminExamKeys.results(variables.examId),
      });
    },
  });
}
