export const studentPortfolioCategories = [
  "essay",
  "project",
  "artwork",
  "certificate",
  "other",
] as const;

export type StudentPortfolioCategory =
  (typeof studentPortfolioCategories)[number];

export const studentPortfolioTitleMaxLength = 180;
export const studentPortfolioDescriptionMaxLength = 2000;
export const studentPortfolioFileUrlMaxLength = 500;

export interface StudentPortfolioItem {
  id: string;
  student_id: string;
  title: string;
  description: string | null;
  category: StudentPortfolioCategory;
  file_url: string | null;
  achievement_date: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentPortfolioCreatePayload {
  title: string;
  description?: string;
  category: StudentPortfolioCategory;
  file_url?: string;
  achievement_date?: string;
}

export interface StudentPortfolioUpdatePayload {
  title?: string;
  description?: string | null;
  category?: StudentPortfolioCategory;
  file_url?: string | null;
  achievement_date?: string | null;
}

export interface StudentPortfolioListResponse {
  status: "success";
  data: StudentPortfolioItem[];
}

export interface StudentPortfolioCreateResponse {
  status: "success";
  data: StudentPortfolioItem;
}

export interface StudentPortfolioItemResponse {
  status: "success";
  data: StudentPortfolioItem;
}

export interface StudentPortfolioEmptyResponse {
  status: "success";
  data: null;
}

export function getSafeStudentPortfolioFileUrl(
  url: string | null | undefined,
): string | null {
  const trimmed = url?.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
  } catch {
    return null;
  }

  return null;
}
