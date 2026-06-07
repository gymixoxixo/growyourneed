export const studentExamTypes = [
  "midterm",
  "final",
  "quiz",
  "practical",
  "mock",
] as const;

export const studentExamStatuses = [
  "scheduled",
  "ongoing",
  "completed",
  "cancelled",
  "postponed",
] as const;

export const studentExamResultStatuses = [
  "pending",
  "graded",
  "absent",
  "disqualified",
] as const;

export type StudentExamType = (typeof studentExamTypes)[number];
export type StudentExamStatus = (typeof studentExamStatuses)[number];
export type StudentExamResultStatus =
  (typeof studentExamResultStatuses)[number];

export interface StudentExam {
  id: string;
  course_id: string | null;
  course_name: string | null;
  title: string;
  exam_type: StudentExamType;
  date: string;
  start_time: string;
  end_time: string;
  room: string | null;
  duration: number | null;
  total_marks: number | null;
  passing_marks: number | null;
  status: StudentExamStatus;
  instructions: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentExamResult {
  id: string;
  exam_id: string;
  exam_title: string | null;
  course_id: string | null;
  course_name: string | null;
  student_id: string;
  marks_obtained: number | null;
  grade: string | null;
  remarks: string | null;
  status: StudentExamResultStatus;
  publish_status: "published";
  published_at: string | null;
  total_marks: number | null;
  passing_marks: number | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentExamListResponse {
  status: "success";
  data: StudentExam[];
}

export interface StudentExamResultListResponse {
  status: "success";
  data: StudentExamResult[];
}
