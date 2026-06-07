import {
  individualHelpArticleCategoryMaxLength,
  individualHelpArticleQueryMaxLength,
} from "./individual";

export const teacherHelpArticleQueryMaxLength =
  individualHelpArticleQueryMaxLength;

export const teacherHelpArticleCategoryMaxLength =
  individualHelpArticleCategoryMaxLength;

export interface TeacherHelpArticle {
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

export interface TeacherHelpCategorySummary {
  category: string;
  article_count: number;
  updated_at: string | null;
}

export interface TeacherHelpArticleFilters {
  q?: string;
  category?: string;
}

export interface TeacherHelpArticleListResponse {
  status: "success";
  data: TeacherHelpArticle[];
}

export interface TeacherHelpArticleResponse {
  status: "success";
  data: TeacherHelpArticle;
}

export interface TeacherHelpCategoriesResponse {
  status: "success";
  data: TeacherHelpCategorySummary[];
}
