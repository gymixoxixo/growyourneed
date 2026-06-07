export const studentContentTypes = [
  "video",
  "pdf",
  "slides",
  "link",
  "document",
] as const;

export type StudentContentType = (typeof studentContentTypes)[number];

export interface StudentCourseContent {
  id: string;
  course_id: string;
  course_name: string | null;
  teacher_id: string;
  teacher_name: string | null;
  title: string;
  content_type: StudentContentType;
  file_url: string | null;
  description: string | null;
  order_index: number;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentCourseContentListResponse {
  status: "success";
  data: StudentCourseContent[];
}

export interface StudentCourseContentResponse {
  status: "success";
  data: StudentCourseContent;
}

export function getSafeStudentContentUrl(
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
