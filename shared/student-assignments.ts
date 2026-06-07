export const studentAssignmentStatuses = ["active", "closed", "draft"] as const;
export const studentSubmissionStatuses = [
  "submitted",
  "graded",
  "returned",
  "late",
] as const;

export type StudentAssignmentStatus = (typeof studentAssignmentStatuses)[number];
export type StudentAssignmentSubmissionStatus =
  (typeof studentSubmissionStatuses)[number];

export const studentAssignmentSubmissionTextMaxLength = 10000;

export interface StudentAssignment {
  id: string;
  course_id: string;
  course_name: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  max_score: number | null;
  status: "pending" | StudentAssignmentSubmissionStatus;
  assignment_status: Exclude<StudentAssignmentStatus, "draft">;
  submission_id: string | null;
  submission_status: StudentAssignmentSubmissionStatus | null;
  submitted_at: string | null;
  submission_score: number | null;
  submission_feedback: string | null;
  submission_file_url: string | null;
  submission_text_content: string | null;
  school_id: string;
  created_at: string;
}

export interface StudentSubmission {
  id: string;
  assignment_id: string;
  student_id: string;
  file_url: string | null;
  text_content: string | null;
  submitted_at: string;
  status: StudentAssignmentSubmissionStatus;
  score: number | null;
  feedback: string | null;
  school_id: string;
}

export interface StudentAssignmentSubmissionCreatePayload {
  text_content?: string;
  notes?: string;
}

export interface StudentAssignmentListResponse {
  status: "success";
  data: StudentAssignment[];
}

export interface StudentSubmissionResponse {
  status: "success";
  data: StudentSubmission;
}

export function getSafeStudentAssignmentSubmissionFileUrl(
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
