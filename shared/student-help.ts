import {
  individualHelpArticleCategoryMaxLength,
  individualHelpArticleQueryMaxLength,
} from "./individual";

export const studentHelpArticleQueryMaxLength =
  individualHelpArticleQueryMaxLength;

export const studentHelpArticleCategoryMaxLength =
  individualHelpArticleCategoryMaxLength;

export interface StudentHelpArticle {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  body_markdown: string;
  category: string;
  icon: string | null;
  sort_order: number;
  updated_at: string;
}

export interface StudentHelpCategorySummary {
  category: string;
  article_count: number;
  updated_at: string | null;
}

export interface StudentHelpArticleFilters {
  q?: string;
  category?: string;
}

export interface StudentHelpArticleListResponse {
  status: "success";
  data: StudentHelpArticle[];
}

export interface StudentHelpArticleResponse {
  status: "success";
  data: StudentHelpArticle;
}

export interface StudentHelpCategoriesResponse {
  status: "success";
  data: StudentHelpCategorySummary[];
}
