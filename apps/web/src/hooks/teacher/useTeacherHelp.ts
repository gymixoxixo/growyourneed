import { useQuery } from "@tanstack/react-query";
import type {
  TeacherHelpArticle,
  TeacherHelpArticleFilters,
  TeacherHelpArticleListResponse,
  TeacherHelpArticleResponse,
  TeacherHelpCategoriesResponse,
  TeacherHelpCategorySummary,
} from "../../../shared/teacher-help";
import apiClient from "../../lib/api-client";

export type {
  TeacherHelpArticle,
  TeacherHelpArticleFilters,
  TeacherHelpArticleListResponse,
  TeacherHelpArticleResponse,
  TeacherHelpCategoriesResponse,
  TeacherHelpCategorySummary,
};

export const TEACHER_HELP_QUERY_KEY = ["teacher-help"] as const;

const normalizeTeacherHelpFilters = (
  filters?: TeacherHelpArticleFilters,
): TeacherHelpArticleFilters => {
  const query = filters?.q?.trim();
  const category = filters?.category?.trim();

  return {
    q: query || undefined,
    category: category || undefined,
  };
};

export function useTeacherHelpCategories() {
  return useQuery<TeacherHelpCategorySummary[]>({
    queryKey: [...TEACHER_HELP_QUERY_KEY, "categories"],
    queryFn: async () => {
      const { data } = await apiClient.get<TeacherHelpCategoriesResponse>(
        "/teacher/help/categories",
      );
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useTeacherHelpArticles(filters?: TeacherHelpArticleFilters) {
  const normalizedFilters = normalizeTeacherHelpFilters(filters);

  return useQuery<TeacherHelpArticle[]>({
    queryKey: [...TEACHER_HELP_QUERY_KEY, "articles", normalizedFilters],
    queryFn: async () => {
      const { data } = await apiClient.get<TeacherHelpArticleListResponse>(
        "/teacher/help/articles",
        {
          params: normalizedFilters,
        },
      );
      return data.data;
    },
  });
}

export function useTeacherHelpArticle(slug: string | null) {
  return useQuery<TeacherHelpArticle>({
    queryKey: [...TEACHER_HELP_QUERY_KEY, "articles", "detail", slug],
    queryFn: async () => {
      if (!slug) {
        throw new Error("Help article slug is required.");
      }

      const { data } = await apiClient.get<TeacherHelpArticleResponse>(
        `/teacher/help/articles/${encodeURIComponent(slug)}`,
      );
      return data.data;
    },
    enabled: Boolean(slug),
  });
}
