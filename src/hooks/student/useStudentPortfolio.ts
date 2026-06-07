import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  StudentPortfolioCreateResponse,
  StudentPortfolioCreatePayload,
  StudentPortfolioEmptyResponse,
  StudentPortfolioItemResponse,
  StudentPortfolioItem,
  StudentPortfolioListResponse,
  StudentPortfolioUpdatePayload,
} from "../../../shared/student-portfolio";
import apiClient from "../../lib/api-client";

export const STUDENT_PORTFOLIO_QUERY_KEY = ["student-portfolio"] as const;

export type {
  StudentPortfolioCategory,
  StudentPortfolioCreateResponse,
  StudentPortfolioCreatePayload,
  StudentPortfolioEmptyResponse,
  StudentPortfolioItemResponse,
  StudentPortfolioItem,
  StudentPortfolioListResponse,
  StudentPortfolioUpdatePayload,
} from "../../../shared/student-portfolio";

export interface StudentPortfolioUpdateMutationPayload
  extends StudentPortfolioUpdatePayload {
  id: string;
}

function comparePortfolioItems(
  left: StudentPortfolioItem,
  right: StudentPortfolioItem,
) {
  const leftAchievementDate = left.achievement_date ?? "";
  const rightAchievementDate = right.achievement_date ?? "";
  if (leftAchievementDate !== rightAchievementDate) {
    return rightAchievementDate.localeCompare(leftAchievementDate);
  }

  return right.created_at.localeCompare(left.created_at);
}

function upsertPortfolioItem(
  currentItems: StudentPortfolioItem[] = [],
  item: StudentPortfolioItem,
) {
  return [
    item,
    ...currentItems.filter((currentItem) => currentItem.id !== item.id),
  ].sort(comparePortfolioItems);
}

function removePortfolioItem(
  currentItems: StudentPortfolioItem[] = [],
  itemId: string,
) {
  return currentItems.filter((currentItem) => currentItem.id !== itemId);
}

export function usePortfolioItems() {
  return useQuery<StudentPortfolioItem[]>({
    queryKey: STUDENT_PORTFOLIO_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<StudentPortfolioListResponse>(
          "/student/portfolio",
        );
      return data.data;
    },
  });
}

export function useAddPortfolioItem() {
  const queryClient = useQueryClient();
  return useMutation<
    StudentPortfolioItem,
    Error,
    StudentPortfolioCreatePayload
  >({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<StudentPortfolioCreateResponse>(
        "/student/portfolio",
        payload,
      );
      return data.data;
    },
    onSuccess: (createdItem) => {
      queryClient.setQueryData<StudentPortfolioItem[]>(
        STUDENT_PORTFOLIO_QUERY_KEY,
        (currentItems) => upsertPortfolioItem(currentItems, createdItem),
      );
      queryClient.invalidateQueries({
        queryKey: STUDENT_PORTFOLIO_QUERY_KEY,
      });
    },
  });
}

export function useUpdatePortfolioItem() {
  const queryClient = useQueryClient();
  return useMutation<
    StudentPortfolioItem,
    Error,
    StudentPortfolioUpdateMutationPayload
  >({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<StudentPortfolioItemResponse>(
        `/student/portfolio/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: (updatedItem) => {
      queryClient.setQueryData<StudentPortfolioItem[]>(
        STUDENT_PORTFOLIO_QUERY_KEY,
        (currentItems) => upsertPortfolioItem(currentItems, updatedItem),
      );
      queryClient.invalidateQueries({
        queryKey: STUDENT_PORTFOLIO_QUERY_KEY,
      });
    },
  });
}

export function useDeletePortfolioItem() {
  const queryClient = useQueryClient();
  return useMutation<StudentPortfolioEmptyResponse, Error, string>({
    mutationFn: async (itemId) => {
      const { data } = await apiClient.delete<StudentPortfolioEmptyResponse>(
        `/student/portfolio/${itemId}`,
      );
      return data;
    },
    onSuccess: (_response, itemId) => {
      queryClient.setQueryData<StudentPortfolioItem[]>(
        STUDENT_PORTFOLIO_QUERY_KEY,
        (currentItems) => removePortfolioItem(currentItems, itemId),
      );
      queryClient.invalidateQueries({
        queryKey: STUDENT_PORTFOLIO_QUERY_KEY,
      });
    },
  });
}
