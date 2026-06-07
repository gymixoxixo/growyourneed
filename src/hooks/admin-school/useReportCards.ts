import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import type {
  AdminReportCard,
  AdminReportCardCreatePayload,
  AdminReportCardDeleteResponse,
  AdminReportCardFilters,
  AdminReportCardGeneratePayload,
  AdminReportCardGenerateResponse,
  AdminReportCardGenerateResult,
  AdminReportCardListResponse,
  AdminReportCardPdfDownloadRequest,
  AdminReportCardPdfDownloadResult,
  AdminReportCardResponse,
  AdminReportCardUpdatePayload,
} from "../../../shared/admin-exams";
import apiClient from "../../lib/api-client";
import {
  downloadBlob,
  getFilenameFromContentDisposition,
} from "../../lib/download-file";

export type ReportCard = AdminReportCard;
export type ReportCardFilters = AdminReportCardFilters;
export type CreateReportCardPayload = AdminReportCardCreatePayload;
export type UpdateReportCardPayload = AdminReportCardUpdatePayload;
export type GenerateReportCardsPayload = AdminReportCardGeneratePayload;
export type DownloadReportCardPdfPayload =
  AdminReportCardPdfDownloadRequest;
export type DownloadReportCardPdfResult =
  AdminReportCardPdfDownloadResult;

const adminReportCardKeys = {
  all: ["report-cards"] as const,
  list: (filters?: ReportCardFilters) =>
    [...adminReportCardKeys.all, "list", filters ?? {}] as const,
};

function buildReportCardParams(
  filters?: ReportCardFilters,
): ReportCardFilters | undefined {
  if (!filters) return undefined;
  return {
    ...(filters.student_id ? { student_id: filters.student_id } : {}),
    ...(filters.term ? { term: filters.term } : {}),
    ...(filters.academic_year
      ? { academic_year: filters.academic_year }
      : {}),
    ...(filters.status ? { status: filters.status } : {}),
  };
}

function sanitizeReportCardFilenamePart(value: string): string {
  const cleaned = value.trim().replace(/[^a-zA-Z0-9]+/g, "_");
  return cleaned.replace(/^_+|_+$/g, "") || "report_card";
}

function buildReportCardPdfFallbackFilename(
  request: DownloadReportCardPdfPayload,
): string {
  const student = sanitizeReportCardFilenamePart(
    request.student_name ?? request.student_id,
  );
  const term = sanitizeReportCardFilenamePart(request.term);
  return `ReportCard_${student}_${term}.pdf`;
}

export function useReportCards(
  filters?: ReportCardFilters,
): UseQueryResult<ReportCard[]> {
  return useQuery<ReportCard[]>({
    queryKey: adminReportCardKeys.list(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminReportCardListResponse>(
        "/report-cards",
        { params: buildReportCardParams(filters) },
      );
      return data.data;
    },
  });
}

export function useCreateReportCard(): UseMutationResult<
  ReportCard,
  Error,
  CreateReportCardPayload
> {
  const queryClient = useQueryClient();
  return useMutation<ReportCard, Error, CreateReportCardPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminReportCardResponse>(
        "/report-cards",
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminReportCardKeys.all });
    },
  });
}

export function useUpdateReportCard(): UseMutationResult<
  ReportCard,
  Error,
  UpdateReportCardPayload
> {
  const queryClient = useQueryClient();
  return useMutation<ReportCard, Error, UpdateReportCardPayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<AdminReportCardResponse>(
        `/report-cards/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminReportCardKeys.all });
    },
  });
}

export function useDeleteReportCard(): UseMutationResult<
  { id: string },
  Error,
  string
> {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, Error, string>({
    mutationFn: async (id) => {
      const { data } =
        await apiClient.delete<AdminReportCardDeleteResponse>(
          `/report-cards/${id}`,
        );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminReportCardKeys.all });
    },
  });
}

export function useGenerateReportCards(): UseMutationResult<
  AdminReportCardGenerateResult,
  Error,
  GenerateReportCardsPayload
> {
  const queryClient = useQueryClient();
  return useMutation<
    AdminReportCardGenerateResult,
    Error,
    GenerateReportCardsPayload
  >({
    mutationFn: async (payload) => {
      const { data } =
        await apiClient.post<AdminReportCardGenerateResponse>(
          "/report-cards/generate",
          payload,
        );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminReportCardKeys.all });
    },
  });
}

export function useDownloadReportCardPdf(): UseMutationResult<
  DownloadReportCardPdfResult,
  Error,
  DownloadReportCardPdfPayload
> {
  return useMutation<
    DownloadReportCardPdfResult,
    Error,
    DownloadReportCardPdfPayload
  >({
    mutationFn: async (request) => {
      const response = await apiClient.get<Blob>(
        `/report-cards/${request.id}/pdf`,
        {
          responseType: "blob",
        },
      );
      const contentDisposition = response.headers["content-disposition"];
      const filename = getFilenameFromContentDisposition(
        typeof contentDisposition === "string" ? contentDisposition : undefined,
        buildReportCardPdfFallbackFilename(request),
      );
      return downloadBlob(response.data, filename);
    },
  });
}
