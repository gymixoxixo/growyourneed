import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface TranscriptRequest {
  id: string;
  student_id: string;
  student_name: string | null;
  purpose: string;
  status: "pending" | "processing" | "ready" | "delivered";
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface RequestTranscriptPayload {
  purpose: string;
  notes?: string;
}

export function useTranscriptRequests() {
  return useQuery<TranscriptRequest[]>({
    queryKey: ["student-transcript-requests"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: TranscriptRequest[];
      }>("/student/transcript-requests");
      return data.data ?? [];
    },
  });
}

export function useRequestTranscript() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, Error, RequestTranscriptPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/student/transcript-requests", payload);
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["student-transcript-requests"],
      }),
  });
}
