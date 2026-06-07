import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  StudentTranscriptRequest,
  StudentTranscriptRequestCreateResponse,
  StudentTranscriptRequestListResponse,
  StudentTranscriptRequestPayload,
} from "../../../shared/student-transcript-requests";
import apiClient from "../../lib/api-client";

export const STUDENT_TRANSCRIPT_REQUESTS_QUERY_KEY = [
  "student-transcript-requests",
] as const;

export type {
  StudentTranscriptRequest,
  StudentTranscriptRequestCreateResponse,
  StudentTranscriptRequestListResponse,
  StudentTranscriptRequestPayload,
  StudentTranscriptRequestStatus,
} from "../../../shared/student-transcript-requests";

export function useTranscriptRequests() {
  return useQuery<StudentTranscriptRequest[]>({
    queryKey: STUDENT_TRANSCRIPT_REQUESTS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<StudentTranscriptRequestListResponse>(
        "/student/transcript-requests",
      );
      return data.data;
    },
  });
}

export function useRequestTranscript() {
  const queryClient = useQueryClient();
  return useMutation<
    StudentTranscriptRequest,
    Error,
    StudentTranscriptRequestPayload
  >({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<
        StudentTranscriptRequestCreateResponse
      >("/student/transcript-requests", payload);
      return data.data;
    },
    onSuccess: (createdRequest) => {
      queryClient.setQueryData<StudentTranscriptRequest[]>(
        STUDENT_TRANSCRIPT_REQUESTS_QUERY_KEY,
        (currentRequests = []) => [
          createdRequest,
          ...currentRequests.filter(
            (request) => request.id !== createdRequest.id,
          ),
        ],
      );
      queryClient.invalidateQueries({
        queryKey: STUDENT_TRANSCRIPT_REQUESTS_QUERY_KEY,
      });
    },
  });
}
