import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import apiClient from "../../lib/api-client";
import type {
  ApiError,
  CreateDocumentPayload,
  Document,
  UpdateDocumentPayload,
} from "../../types";
import type {
  CreateIndividualTrainingSourcePayload,
  IndividualKnowledgeStats,
  IndividualTrainingJob,
  IndividualTrainingJobStartResult,
  IndividualTrainingSource,
  UpdateIndividualTrainingSourcePayload,
} from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";
import {
  invalidateIndividualDocumentCaches,
  invalidateIndividualKnowledgeCaches,
  invalidateIndividualTrainingCaches,
} from "./cache";

interface IndividualApiResponse<T> {
  status: "success";
  data: T;
}

interface IndividualListResponse<T> extends IndividualApiResponse<T[]> {
  results?: number;
}

interface IndividualStatusResponse {
  status: "success";
  message?: string;
}

export interface IndividualKnowledgeDocument {
  id: string;
  title: string;
  type: string | null;
  created_at: string;
}

export interface IngestIndividualDocumentPayload {
  id: string;
}

export interface IngestIndividualDocumentResult {
  id: string;
  title: string;
  chunkCount: number;
  embeddedCount: number;
  document: Document;
}

export interface IngestIndividualFileResult
  extends IngestIndividualDocumentResult {
  wordCount: number;
  pageCount: number | null;
}

const getApiErrorMessage = (error: ApiError, fallback: string) =>
  error.response?.data?.message || error.message || fallback;

export function useIndividualLibraryDocuments() {
  return useQuery<Document[]>({
    queryKey: individualQueryKeys.libraryDocuments(),
    queryFn: async () => {
      const { data } = await apiClient.get<IndividualListResponse<Document>>(
        "/documents",
      );
      return data.data;
    },
  });
}

export function useCreateIndividualDocument() {
  const queryClient = useQueryClient();

  return useMutation<Document, ApiError, CreateDocumentPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<IndividualApiResponse<Document>>(
        "/documents",
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      invalidateIndividualDocumentCaches(queryClient);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to create document"));
    },
  });
}

export function useUpdateIndividualDocument() {
  const queryClient = useQueryClient();

  return useMutation<Document, ApiError, UpdateDocumentPayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<IndividualApiResponse<Document>>(
        `/documents/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      invalidateIndividualDocumentCaches(queryClient);
      toast.success("Document updated");
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to update document"));
    },
  });
}

export function useDeleteIndividualDocument() {
  const queryClient = useQueryClient();

  return useMutation<IndividualStatusResponse, ApiError, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<IndividualStatusResponse>(
        `/documents/${id}`,
      );
      return data;
    },
    onSuccess: () => {
      invalidateIndividualDocumentCaches(queryClient);
      toast.success("Document deleted");
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to delete document"));
    },
  });
}

export function useIndividualKnowledgeDocuments() {
  return useQuery<IndividualKnowledgeDocument[]>({
    queryKey: individualQueryKeys.knowledgeDocuments(),
    queryFn: async () => {
      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualKnowledgeDocument[]>
      >("/concierge/documents");
      return data.data;
    },
  });
}

export function useIngestIndividualDocument() {
  const queryClient = useQueryClient();

  return useMutation<
    IngestIndividualDocumentResult,
    ApiError,
    IngestIndividualDocumentPayload
  >({
    mutationFn: async ({ id }) => {
      const { data } = await apiClient.post<
        IndividualApiResponse<IngestIndividualDocumentResult>
      >(`/documents/${id}/ingest`);
      return data.data;
    },
    onSuccess: () => {
      invalidateIndividualKnowledgeCaches(queryClient);
      toast.success("Document ingested successfully");
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to ingest document"));
    },
  });
}

export function useIngestIndividualFile() {
  const queryClient = useQueryClient();

  return useMutation<IngestIndividualFileResult, ApiError, FormData>({
    mutationFn: async (formData) => {
      const { data } = await apiClient.post<
        IndividualApiResponse<IngestIndividualFileResult>
      >("/concierge/ingest/file", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data.data;
    },
    onSuccess: (result) => {
      invalidateIndividualKnowledgeCaches(queryClient);
      toast.success(
        `Ingested "${result.title}" - ${result.wordCount} words, ${result.chunkCount} chunks`,
      );
    },
    onError: (error) => {
      toast.error(
        getApiErrorMessage(error, "Failed to upload and ingest file"),
      );
    },
  });
}

export function useIndividualTrainingSources() {
  return useQuery<IndividualTrainingSource[]>({
    queryKey: individualQueryKeys.trainingSources(),
    queryFn: async () => {
      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualTrainingSource[]>
      >("/training/sources");
      return data.data;
    },
  });
}

export function useCreateIndividualTrainingSource() {
  const queryClient = useQueryClient();

  return useMutation<
    IndividualTrainingSource,
    ApiError,
    CreateIndividualTrainingSourcePayload
  >({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<
        IndividualApiResponse<IndividualTrainingSource>
      >("/training/sources", payload);
      return data.data;
    },
    onSuccess: (source) => {
      invalidateIndividualTrainingCaches(queryClient);
      toast.success(
        source.source_type === "url"
          ? "Training source saved"
          : "Training source added and embedded",
      );
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to add training source"));
    },
  });
}

export function useUpdateIndividualTrainingSource() {
  const queryClient = useQueryClient();

  return useMutation<
    IndividualTrainingSource,
    ApiError,
    UpdateIndividualTrainingSourcePayload
  >({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.patch<
        IndividualApiResponse<IndividualTrainingSource>
      >(`/training/sources/${id}`, payload);
      return data.data;
    },
    onSuccess: () => {
      invalidateIndividualTrainingCaches(queryClient);
      toast.success("Training source updated");
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to update training source"));
    },
  });
}

export function useDeleteIndividualTrainingSource() {
  const queryClient = useQueryClient();

  return useMutation<IndividualStatusResponse, ApiError, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<IndividualStatusResponse>(
        `/training/sources/${id}`,
      );
      return data;
    },
    onSuccess: () => {
      invalidateIndividualTrainingCaches(queryClient);
      toast.success("Training source removed");
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to delete training source"));
    },
  });
}

export function useIndividualKnowledgeStats() {
  return useQuery<IndividualKnowledgeStats>({
    queryKey: individualQueryKeys.knowledgeStats(),
    queryFn: async () => {
      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualKnowledgeStats>
      >("/training/stats");
      return data.data;
    },
    staleTime: 30_000,
  });
}

const trainingJobStillRunning = (jobs?: IndividualTrainingJob[]) =>
  jobs?.some((job) => job.status === "pending" || job.status === "processing") ??
  false;

export function useIndividualTrainingJobs() {
  return useQuery<IndividualTrainingJob[]>({
    queryKey: individualQueryKeys.trainingJobs(),
    queryFn: async () => {
      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualTrainingJob[]>
      >("/training/jobs");
      return data.data;
    },
    refetchInterval: (query) =>
      trainingJobStillRunning(query.state.data) ? 5_000 : false,
  });
}

export function useIndividualTrainingJobStatus(jobId: string | null) {
  return useQuery<IndividualTrainingJob>({
    queryKey: individualQueryKeys.trainingJob(jobId),
    queryFn: async () => {
      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualTrainingJob>
      >(`/training/jobs/${jobId}`);
      return data.data;
    },
    enabled: Boolean(jobId),
    refetchInterval: (query) => {
      const job = query.state.data;
      return job && (job.status === "pending" || job.status === "processing")
        ? 2_000
        : false;
    },
  });
}

export function useStartIndividualTrainingJob() {
  const queryClient = useQueryClient();

  return useMutation<IndividualTrainingJobStartResult, ApiError>({
    mutationFn: async () => {
      const { data } = await apiClient.post<
        IndividualApiResponse<IndividualTrainingJobStartResult>
      >("/training/jobs");
      return data.data;
    },
    onSuccess: () => {
      invalidateIndividualTrainingCaches(queryClient);
      toast.success("Training job started");
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to start training"));
    },
  });
}
