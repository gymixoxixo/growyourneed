import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export interface ParentExam {
  id: string;
  title: string;
  student_id: string | null;
  student_name: string | null;
  subject: string | null;
  course_id: string | null;
  course_name: string | null;
  exam_type: string | null;
  exam_date: string | null;
  start_time: string | null;
  end_time: string | null;
  duration_minutes: number | null;
  total_marks: number | null;
  max_marks: number | null;
  room: string | null;
  status: string;
  school_id: string;
  created_at: string;
}

interface ParentExamApiRow {
  id: string;
  title: string;
  student_id: string | null;
  student_name: string | null;
  course_id: string | null;
  course_name: string | null;
  exam_type: string | null;
  date: string | null;
  start_time: string | null;
  end_time: string | null;
  max_marks: number | null;
  room: string | null;
  status: string;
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
  status: string;
  publish_status: "published";
  published_at: string | null;
  school_id: string;
  created_at: string;
}

const PARENT_EXAMS_QUERY_KEY = ["parent-exams"] as const;
const PARENT_EXAM_RESULTS_QUERY_KEY = ["parent-exam-results"] as const;
const PARENT_EXAM_LIVE_EVENTS = [
  "exam:created",
  "exam:updated",
  "exam:deleted",
] as const;
const PARENT_EXAM_RESULT_LIVE_EVENTS = [
  "exam-result:created",
  "exam-result:updated",
  "exam-result:published",
  "exam-result:withheld",
] as const;
const PARENT_EXAM_LIVE_QUERY_KEYS = [PARENT_EXAMS_QUERY_KEY] as const;
const PARENT_EXAM_RESULT_LIVE_QUERY_KEYS = [
  PARENT_EXAM_RESULTS_QUERY_KEY,
] as const;

export function useParentExams() {
  useSchoolLiveUpdates(PARENT_EXAM_LIVE_EVENTS, PARENT_EXAM_LIVE_QUERY_KEYS);

  return useQuery<ParentExam[]>({
    queryKey: PARENT_EXAMS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ParentExamApiRow[];
      }>("/parent/exams");
      return (data.data ?? []).map((exam) => ({
        id: exam.id,
        title: exam.title,
        student_id: exam.student_id,
        student_name: exam.student_name,
        subject: exam.course_name,
        course_id: exam.course_id,
        course_name: exam.course_name,
        exam_type: exam.exam_type,
        exam_date: exam.date,
        start_time: exam.start_time,
        end_time: exam.end_time,
        duration_minutes: minutesBetween(exam.start_time, exam.end_time),
        total_marks: exam.max_marks,
        max_marks: exam.max_marks,
        room: exam.room,
        status: exam.status,
        school_id: exam.school_id,
        created_at: exam.created_at,
      }));
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

function minutesBetween(start: string | null, end: string | null): number | null {
  if (!start || !end) return null;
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

export function useParentExamResults() {
  useSchoolLiveUpdates(
    PARENT_EXAM_RESULT_LIVE_EVENTS,
    PARENT_EXAM_RESULT_LIVE_QUERY_KEYS,
  );

  return useQuery<ParentExamResult[]>({
    queryKey: PARENT_EXAM_RESULTS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ParentExamResult[];
      }>("/parent/exams/results");
      return data.data ?? [];
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

