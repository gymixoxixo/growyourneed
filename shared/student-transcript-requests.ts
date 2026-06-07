export const studentTranscriptRequestStatuses = [
  "pending",
  "processing",
  "ready",
  "delivered",
] as const;

export type StudentTranscriptRequestStatus =
  (typeof studentTranscriptRequestStatuses)[number];

export const studentTranscriptPurposeMaxLength = 500;
export const studentTranscriptNotesMaxLength = 2000;

export interface StudentTranscriptRequest {
  id: string;
  student_id: string;
  student_name: string | null;
  purpose: string;
  status: StudentTranscriptRequestStatus;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentTranscriptRequestPayload {
  purpose: string;
  notes?: string;
}

export interface StudentTranscriptRequestListResponse {
  status: "success";
  data: StudentTranscriptRequest[];
}

export interface StudentTranscriptRequestCreateResponse {
  status: "success";
  data: StudentTranscriptRequest;
}
