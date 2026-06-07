import type {
  AdminExamResultPublishStatus,
  AdminExamResultStatus,
  AdminExamStatus,
  AdminExamType,
} from "./admin-exams";

export type ParentExamType = AdminExamType;
export type ParentExamStatus = AdminExamStatus;
export type ParentExamResultStatus = AdminExamResultStatus;
export type ParentExamResultPublishStatus = Extract<
  AdminExamResultPublishStatus,
  "published"
>;

export interface ParentExamScheduleRow {
  id: string;
  title: string;
  student_id: string | null;
  student_name: string | null;
  course_id: string | null;
  course_name: string | null;
  exam_type: ParentExamType | null;
  date: string | null;
  start_time: string | null;
  end_time: string | null;
  max_marks: number | null;
  room: string | null;
  status: ParentExamStatus;
  school_id: string;
  created_at: string;
}

export interface ParentExam {
  id: string;
  title: string;
  student_id: string | null;
  student_name: string | null;
  subject: string | null;
  course_id: string | null;
  course_name: string | null;
  exam_type: ParentExamType | null;
  exam_date: string | null;
  start_time: string | null;
  end_time: string | null;
  duration_minutes: number | null;
  total_marks: number | null;
  max_marks: number | null;
  room: string | null;
  status: ParentExamStatus;
  school_id: string;
  created_at: string;
}

export interface ParentExamResult {
  id: string;
  exam_id: string;
  exam_title: string | null;
  student_id: string;
  student_name: string | null;
  marks_obtained: number | null;
  grade: string | null;
  status: ParentExamResultStatus;
  publish_status: ParentExamResultPublishStatus;
  published_at: string | null;
  school_id: string;
  created_at: string;
}

export interface ParentExamsListResponse {
  status: "success";
  data: ParentExamScheduleRow[];
}

export interface ParentExamResultsListResponse {
  status: "success";
  data: ParentExamResult[];
}

export function getParentExamDurationMinutes(
  start: string | null,
  end: string | null,
): number | null {
  if (!start || !end) {
    return null;
  }

  const [startHour, startMinute] = start.split(":").map(Number);
  const [endHour, endMinute] = end.split(":").map(Number);
  if (
    startHour === undefined ||
    startMinute === undefined ||
    endHour === undefined ||
    endMinute === undefined ||
    Number.isNaN(startHour) ||
    Number.isNaN(startMinute) ||
    Number.isNaN(endHour) ||
    Number.isNaN(endMinute)
  ) {
    return null;
  }

  const startTotal = startHour * 60 + startMinute;
  const endTotal = endHour * 60 + endMinute;
  return endTotal > startTotal ? endTotal - startTotal : null;
}

export function toParentExam(row: ParentExamScheduleRow): ParentExam {
  return {
    id: row.id,
    title: row.title,
    student_id: row.student_id,
    student_name: row.student_name,
    subject: row.course_name,
    course_id: row.course_id,
    course_name: row.course_name,
    exam_type: row.exam_type,
    exam_date: row.date,
    start_time: row.start_time,
    end_time: row.end_time,
    duration_minutes: getParentExamDurationMinutes(
      row.start_time,
      row.end_time,
    ),
    total_marks: row.max_marks,
    max_marks: row.max_marks,
    room: row.room,
    status: row.status,
    school_id: row.school_id,
    created_at: row.created_at,
  };
}
