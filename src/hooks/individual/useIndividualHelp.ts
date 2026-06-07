import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type {
  HelpArticle,
  IndividualHelpCategorySummary,
  IndividualHelpArticleFilters,
} from "../../types/individual";
import {
  individualHelpArticleCategoryMaxLength,
  individualHelpArticleQueryMaxLength,
  individualQueryKeys,
} from "../../types/individual";

interface IndividualApiResponse<T> {
  status: "success";
  data: T;
}

export const normalizeIndividualHelpArticleFilters = (
  filters?: IndividualHelpArticleFilters,
): IndividualHelpArticleFilters => {
  const query = filters?.q
    ?.trim()
    .slice(0, individualHelpArticleQueryMaxLength);
  const category = filters?.category
    ?.trim()
    .slice(0, individualHelpArticleCategoryMaxLength);

  return {
    q: query || undefined,
    category: category || undefined,
  };
};

export function useIndividualHelpArticles(
  filters?: IndividualHelpArticleFilters,
) {
  const normalizedFilters = normalizeIndividualHelpArticleFilters(filters);

  return useQuery<HelpArticle[]>({
    queryKey: individualQueryKeys.helpArticles(normalizedFilters),
    queryFn: async () => {
      const { data } = await apiClient.get<IndividualApiResponse<HelpArticle[]>>(
        "/individual/help/articles",
        {
          params: normalizedFilters,
        },
      );
      return data.data;
    },
  });
}

export function useIndividualHelpArticle(slug: string | null) {
  return useQuery<HelpArticle>({
    queryKey: individualQueryKeys.helpArticle(slug),
    queryFn: async () => {
      if (!slug) {
        throw new Error("Help article slug is required.");
      }

      const { data } = await apiClient.get<IndividualApiResponse<HelpArticle>>(
        `/individual/help/articles/${encodeURIComponent(slug)}`,
      );
      return data.data;
    },
    enabled: Boolean(slug),
  });
}

export function useIndividualHelpCategories() {
  return useQuery<IndividualHelpCategorySummary[]>({
    queryKey: individualQueryKeys.helpCategories(),
    queryFn: async () => {
      const { data } = await apiClient.get<
        IndividualApiResponse<IndividualHelpCategorySummary[]>
      >("/individual/help/categories");
      return data.data;
    },
    staleTime: 1000 * 60 * 5,
  });
}
