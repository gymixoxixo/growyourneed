import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import toast from 'react-hot-toast';
import type { Document, CreateDocumentPayload, UpdateDocumentPayload, ApiError } from '../../types';

// AI Concierge documents
export function useConciergeDocuments() {
  return useQuery({
    queryKey: ['concierge-documents'],
    queryFn: async () => {
      const { data } = await apiClient.get('/concierge/documents');
      return data.data;
    },
  });
}

export function useIngestDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (doc: { title: string; content: string; type?: string }) => {
      const { data } = await apiClient.post('/concierge/ingest', doc);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['concierge-documents'] });
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      toast.success('Document ingested successfully');
    },
    onError: (error: ApiError) => {
      toast.error(error.response?.data?.message || 'Failed to ingest document');
    }
  });
}

export function useIngestFile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (formData: FormData) => {
      const { data } = await apiClient.post('/concierge/ingest/file', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['concierge-documents'] });
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: ['knowledge-stats'] });
      toast.success(`Ingested "${data.title}" — ${data.wordCount} words, ${data.chunkCount} chunks`);
    },
    onError: (error: ApiError) => {
      toast.error(error.response?.data?.message || 'Failed to upload and ingest file');
    }
  });
}

// Document management CRUD
export function useDocuments() {
  return useQuery<Document[]>({
    queryKey: ['documents'],
    queryFn: async () => {
      const { data } = await apiClient.get('/documents');
      return data.data;
    },
  });
}

export function useCreateDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (doc: CreateDocumentPayload) => {
      const { data } = await apiClient.post('/documents', doc);
      return data.data as Document;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['documents'] }),
  });
}

export function useUpdateDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...doc }: UpdateDocumentPayload) => {
      const { data } = await apiClient.put(`/documents/${id}`, doc);
      return data.data as Document;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['documents'] }),
  });
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/documents/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['documents'] }),
  });
}
