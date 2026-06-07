import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import type {
  ConciergeDocument,
  ConciergeIngestDocumentRequest,
  ConciergeIngestDocumentResponse,
  ConciergeIngestFileResponse,
  ConciergeSuccessResponse,
} from "../../../shared/concierge";
import type {
  DocumentCreatePayload,
  DocumentDeleteResponse,
  DocumentListFilters,
  DocumentListResponse,
  DocumentRecord,
  DocumentResponse,
  DocumentUpdatePayload,
} from "../../../shared/documents";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";

export function useConciergeDocuments() {
  return useQuery<ConciergeDocument[]>({
    queryKey: ["concierge-documents"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<ConciergeSuccessResponse<ConciergeDocument[]>>(
          "/concierge/documents",
        );
      return data.data;
    },
  });
}

export function useIngestDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (doc: ConciergeIngestDocumentRequest) => {
      const { data } =
        await apiClient.post<
          ConciergeSuccessResponse<ConciergeIngestDocumentResponse>
        >("/concierge/ingest", doc);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["concierge-documents"] });
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      toast.success("Document ingested successfully");
    },
    onError: (error: ApiError) => {
      toast.error(error.response?.data?.message || "Failed to ingest document");
    },
  });
}

export function useIngestFile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (formData: FormData) => {
      const { data } =
        await apiClient.post<
          ConciergeSuccessResponse<ConciergeIngestFileResponse>
        >("/concierge/ingest/file", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      return data.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["concierge-documents"] });
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["knowledge-stats"] });
      toast.success(
        `Ingested "${data.title}" - ${data.wordCount} words, ${data.chunkCount} chunks`,
      );
    },
    onError: (error: ApiError) => {
      toast.error(
        error.response?.data?.message || "Failed to upload and ingest file",
      );
    },
  });
}

export function useDeleteConciergeDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/concierge/documents/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["concierge-documents"] });
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["knowledge-stats"] });
      toast.success("Document removed");
    },
    onError: (error: ApiError) => {
      toast.error(error.response?.data?.message || "Failed to delete document");
    },
  });
}

function documentFiltersKey(params?: DocumentListFilters) {
  return {
    type: params?.type ?? null,
    status: params?.status ?? null,
    search: params?.search ?? null,
  };
}

export function useDocuments(params?: DocumentListFilters) {
  return useQuery<DocumentRecord[]>({
    queryKey: ["documents", documentFiltersKey(params)],
    queryFn: async () => {
      const { data } = await apiClient.get<DocumentListResponse>(
        "/documents",
        { params },
      );
      return data.data;
    },
  });
}

export function useCreateDocument() {
  const queryClient = useQueryClient();
  return useMutation<DocumentRecord, ApiError, DocumentCreatePayload>({
    mutationFn: async (doc) => {
      const { data } = await apiClient.post<DocumentResponse>(
        "/documents",
        doc,
      );
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["documents"] }),
  });
}

export function useUpdateDocument() {
  const queryClient = useQueryClient();
  return useMutation<DocumentRecord, ApiError, DocumentUpdatePayload>({
    mutationFn: async ({ id, ...doc }) => {
      const { data } = await apiClient.put<DocumentResponse>(
        `/documents/${id}`,
        doc,
      );
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["documents"] }),
  });
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();
  return useMutation<string, ApiError, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<DocumentDeleteResponse>(
        `/documents/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["documents"] }),
  });
}
