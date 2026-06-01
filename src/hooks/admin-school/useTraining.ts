import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";

// ── Types ───────────────────────────────────────────

export interface TrainingSource {
  id: string;
  school_id: string;
  source_type: "document" | "url" | "text" | "qa_pair";
  title: string;
  content?: string;
  url?: string;
  question?: string;
  answer?: string;
  status: "active" | "archived";
  chunk_count: number;
  embedded: number;
  created_at: string;
  updated_at: string;
}

export interface TrainingJob {
  id: string;
  school_id: string;
  status: "pending" | "processing" | "completed" | "failed";
  total_docs: number;
  processed_docs: number;
  total_chunks: number;
  embedded_chunks: number;
  error_message?: string;
  model_name?: string;
  started_by: string;
  created_at: string;
  completed_at?: string;
}

export interface KnowledgeStats {
  totalDocs: number;
  totalChunks: number;
  embeddedChunks: number;
  trainingSources: number;
  embeddingCoverage: number;
  lastTrainingJob: TrainingJob | null;
  vectorDimensions: number | null;
  model: string;
  totalEntities: number;
  totalSummaries: number;
  avgSearchTimeMs: number;
  totalSearches: number;
}

// ── Training Sources ────────────────────────────────

export function useTrainingSources() {
  return useQuery<TrainingSource[]>({
    queryKey: ["training-sources"],
    queryFn: async () => {
      const { data } = await apiClient.get("/training/sources");
      return data.data;
    },
  });
}

export function useCreateTrainingSource() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (source: {
      source_type: "document" | "url" | "text" | "qa_pair";
      title: string;
      content?: string;
      url?: string;
      question?: string;
      answer?: string;
    }) => {
      const { data } = await apiClient.post("/training/sources", source);
      return data.data as TrainingSource;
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
      const { data } = await apiClient.get("/training/jobs");
      return data.data;
    },
    refetchInterval: 5000,
  });
}

export function useTrainingJobStatus(jobId: string | null) {
  return useQuery<TrainingJob>({
    queryKey: ["training-job", jobId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/training/jobs/${jobId}`);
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
      const { data } = await apiClient.post("/training/jobs");
      return data.data as { jobId: string; status: string };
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
      const { data } = await apiClient.get("/training/stats");
      return data.data;
    },
    staleTime: 30_000,
  });
}
