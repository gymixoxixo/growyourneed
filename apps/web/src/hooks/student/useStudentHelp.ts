import { useQuery } from "@tanstack/react-query";
import type {
  StudentHelpArticle,
  StudentHelpArticleFilters,
  StudentHelpArticleListResponse,
  StudentHelpArticleResponse,
  StudentHelpCategoriesResponse,
  StudentHelpCategorySummary,
} from "../../../shared/student-help";
import apiClient from "../../lib/api-client";

export type {
  StudentHelpArticle,
  StudentHelpArticleFilters,
  StudentHelpArticleListResponse,
  StudentHelpArticleResponse,
  StudentHelpCategoriesResponse,
  StudentHelpCategorySummary,
};

export const STUDENT_HELP_QUERY_KEY = ["student-help"] as const;

const normalizeStudentHelpFilters = (
  filters?: StudentHelpArticleFilters,
): StudentHelpArticleFilters => {
  const query = filters?.q?.trim();
  const category = filters?.category?.trim();

  return {
    q: query || undefined,
    category: category || undefined,
  };
};

export function useStudentHelpCategories() {
  return useQuery<StudentHelpCategorySummary[]>({
    queryKey: [...STUDENT_HELP_QUERY_KEY, "categories"],
    queryFn: async () => {
      const { data } = await apiClient.get<StudentHelpCategoriesResponse>(
        "/student/help/categories",
      );
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useStudentHelpArticles(filters?: StudentHelpArticleFilters) {
  const normalizedFilters = normalizeStudentHelpFilters(filters);

  return useQuery<StudentHelpArticle[]>({
    queryKey: [...STUDENT_HELP_QUERY_KEY, "articles", normalizedFilters],
    queryFn: async () => {
      const { data } = await apiClient.get<StudentHelpArticleListResponse>(
        "/student/help/articles",
        {
          params: normalizedFilters,
        },
      );
      return data.data;
    },
  });
}

export function useStudentHelpArticle(slug: string | null) {
  return useQuery<StudentHelpArticle>({
    queryKey: [...STUDENT_HELP_QUERY_KEY, "articles", "detail", slug],
    queryFn: async () => {
      if (!slug) {
        throw new Error("Help article slug is required.");
      }

      const { data } = await apiClient.get<StudentHelpArticleResponse>(
        `/student/help/articles/${encodeURIComponent(slug)}`,
      );
      return data.data;
    },
    enabled: Boolean(slug),
  });
}
