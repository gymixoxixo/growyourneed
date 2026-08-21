export const parentAssignmentStatuses = ["active", "closed", "draft"] as const;
export const parentAssignmentSubmissionStatuses = [
  "submitted",
  "graded",
  "returned",
  "late",
] as const;
export const parentVisibleAssignmentStatuses = ["active", "closed"] as const;

export type ParentAssignmentStatus = (typeof parentAssignmentStatuses)[number];
export type ParentVisibleAssignmentStatus = (typeof parentVisibleAssignmentStatuses)[number];
export type ParentAssignmentSubmissionStatus = (typeof parentAssignmentSubmissionStatuses)[number];
export type ParentAssignmentTaskStatus = "pending" | ParentAssignmentSubmissionStatus;

export interface ParentChildAssignment {
  id: string;
  title: string;
  description: string | null;
  course_id: string;
  course_name: string | null;
  student_id: string;
  student_name: string | null;
  due_date: string | null;
  status: ParentVisibleAssignmentStatus;
  max_score: number | null;
  submission_id: string | null;
  submission_status: ParentAssignmentSubmissionStatus | null;
  submitted_at: string | null;
  submission_score: number | null;
  submission_feedback: string | null;
  submission_file_url: string | null;
  submission_text_content: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface ParentAssignmentsListResponse {
  status: "success";
  data: ParentChildAssignment[];
}

export function getParentAssignmentTaskStatus(
  assignment: ParentChildAssignment,
): ParentAssignmentTaskStatus {
  return assignment.submission_status ?? "pending";
}

export function isParentAssignmentCompleted(assignment: ParentChildAssignment): boolean {
  return assignment.submission_status !== null;
}

export function getSafeParentAssignmentSubmissionFileUrl(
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
