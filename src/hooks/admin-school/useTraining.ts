import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import type {
  ConciergeKnowledgeStats,
  ConciergeSuccessResponse,
  ConciergeTrainingJob,
  ConciergeTrainingJobStartResponse,
  ConciergeTrainingSource,
  ConciergeTrainingSourceCreateRequest,
} from "../../../shared/concierge";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";

// ── Types ───────────────────────────────────────────

export type TrainingSource = ConciergeTrainingSource;
export type TrainingJob = ConciergeTrainingJob;
export type KnowledgeStats = ConciergeKnowledgeStats;

// ── Training Sources ────────────────────────────────

export function useTrainingSources() {
  return useQuery<TrainingSource[]>({
    queryKey: ["training-sources"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<ConciergeSuccessResponse<TrainingSource[]>>(
          "/training/sources",
        );
      return data.data;
    },
  });
}

export function useCreateTrainingSource() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (source: ConciergeTrainingSourceCreateRequest) => {
      const { data } =
        await apiClient.post<ConciergeSuccessResponse<TrainingSource>>(
          "/training/sources",
          source,
        );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["training-sources"] });
      queryClient.invalidateQueries({ queryKey: ["knowledge-stats"] });
      toast.success("Training source added and embedded");
    },
    onError: (error: ApiError) => {
      const msg =
        error.response?.data?.message || "Failed to add training source";
      toast.error(msg);
    },
  });
}

export function useDeleteTrainingSource() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/training/sources/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["training-sources"] });
      queryClient.invalidateQueries({ queryKey: ["knowledge-stats"] });
      toast.success("Training source removed");
    },
    onError: () => toast.error("Failed to delete training source"),
  });
}

// ── Training Jobs ───────────────────────────────────

export function useTrainingJobs() {
  return useQuery<TrainingJob[]>({
    queryKey: ["training-jobs"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<ConciergeSuccessResponse<TrainingJob[]>>(
          "/training/jobs",
        );
      return data.data;
    },
    refetchInterval: 5000,
  });
}

export function useTrainingJobStatus(jobId: string | null) {
  return useQuery<TrainingJob>({
    queryKey: ["training-job", jobId],
    queryFn: async () => {
      const { data } =
        await apiClient.get<ConciergeSuccessResponse<TrainingJob>>(
          `/training/jobs/${jobId}`,
        );
      return data.data;
    },
    enabled: !!jobId,
    refetchInterval: (query) => {
      const job = query.state.data;
      if (job && (job.status === "pending" || job.status === "processing"))
        return 2000;
      return false;
    },
  });
}

export function useStartTrainingJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } =
        await apiClient.post<
          ConciergeSuccessResponse<ConciergeTrainingJobStartResponse>
        >("/training/jobs");
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["training-jobs"] });
      toast.success("Training job started!");
    },
    onError: (error: ApiError) => {
      const msg = error.response?.data?.message || "Failed to start training";
      toast.error(msg);
    },
  });
}

// ── Knowledge Stats ─────────────────────────────────

export function useKnowledgeStats() {
  return useQuery<KnowledgeStats>({
    queryKey: ["knowledge-stats"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<ConciergeSuccessResponse<KnowledgeStats>>(
          "/training/stats",
        );
      return data.data;
    },
    staleTime: 30_000,
  });
}
