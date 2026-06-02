import db from "../db";
import type { AuthUser } from "../middleware/auth";
import { AppError } from "../utils/error-handler";

export type ExamResultPublishStatus = "draft" | "published" | "withheld";

export interface ExamAccessRow {
  id: string;
  course_id: string | null;
  invigilator_id: string | null;
  max_marks: number | null;
  status: string;
}

export interface ExamResultAccessRow {
  id: string;
  exam_id: string;
  student_id: string;
  publish_status: ExamResultPublishStatus | null;
}

export const VISIBLE_EXAM_RESULT_SQL =
  "COALESCE(er.publish_status, 'published') = 'published'";

export const EXAM_JOIN_COLS = `e.id, e.title, e.course_id, e.exam_type,
  e.date, e.start_time, e.end_time, e.room, e.max_marks, e.passing_marks,
  e.status, e.instructions, e.invigilator_id, e.school_id,
  c.name AS course_name, u.name AS invigilator_name,
  e.created_at, e.updated_at`;

export const EXAM_RESULT_JOIN_COLS = `er.id, er.exam_id, er.student_id,
  er.marks_obtained, er.grade, er.remarks, er.status,
  COALESCE(er.publish_status, 'published') AS publish_status,
  er.published_at, er.school_id, s.name AS student_name,
  e.title AS exam_title, e.course_id, c.name AS course_name,
  er.created_at, er.updated_at`;

export function requireExamSchoolId(user: AuthUser): string {
  if (!user.school_id) {
    throw new AppError("School-scoped access required", 403);
  }
  return user.school_id;
}

export function normalizeExamResultPublishStatus(
  value: string | null | undefined,
): ExamResultPublishStatus {
  if (value === "draft" || value === "published" || value === "withheld") {
    return value;
  }
  return "published";
}

export function assertExamResultPublishStatus(
  value: string,
): asserts value is ExamResultPublishStatus {
  if (value !== "draft" && value !== "published" && value !== "withheld") {
    throw new AppError("Invalid exam result publish status", 400);
  }
}

export function assertExamScore(value: number | undefined, maxMarks: number) {
  if (value === undefined) return;
  if (!Number.isFinite(value) || value < 0 || value > maxMarks) {
    throw new AppError("Marks must be between zero and exam maximum marks", 400);
  }
}

export function getManageableExam(
  user: AuthUser,
  examId: string,
): ExamAccessRow | undefined {
  const schoolId = requireExamSchoolId(user);
  if (user.role === "admin") {
    return db
      .prepare(
        `SELECT id, course_id, invigilator_id, max_marks, status
         FROM exams
         WHERE id = ? AND school_id = ?`,
      )
      .get(examId, schoolId) as ExamAccessRow | undefined;
  }

  if (user.role === "teacher") {
    return db
      .prepare(
        `SELECT e.id, e.course_id, e.invigilator_id, e.max_marks, e.status
         FROM exams e
         LEFT JOIN courses c
           ON c.id = e.course_id
          AND c.school_id = e.school_id
         WHERE e.id = ?
           AND e.school_id = ?
           AND (c.teacher_id = ? OR e.invigilator_id = ?)`,
      )
      .get(examId, schoolId, user.id, user.id) as ExamAccessRow | undefined;
  }

  return undefined;
}

export function assertManageableExam(user: AuthUser, examId: string): ExamAccessRow {
  const exam = getManageableExam(user, examId);
  if (!exam) {
    throw new AppError("Exam not found", 404);
  }
  return exam;
}

export function assertCanManageExamCourse(
  user: AuthUser,
  courseId: string | null | undefined,
) {
  if (!courseId) return;
  const schoolId = requireExamSchoolId(user);
  const course = db
    .prepare("SELECT id, teacher_id FROM courses WHERE id = ? AND school_id = ?")
    .get(courseId, schoolId) as { id: string; teacher_id: string | null } | undefined;
  if (!course) {
    throw new AppError("Course not found", 404);
  }
  if (user.role === "teacher" && course.teacher_id !== user.id) {
    throw new AppError("Course not found or not yours", 403);
  }
}

export function assertExamStudentEligible(
  user: AuthUser,
  exam: ExamAccessRow,
  studentId: string,
) {
  const schoolId = requireExamSchoolId(user);
  assertActiveStudentInSchool(studentId, schoolId);

  const attendee = db
    .prepare(
      `SELECT id
       FROM exam_attendees
       WHERE exam_id = ?
         AND student_id = ?
         AND school_id = ?
         AND attendance_status != 'excused'`,
    )
    .get(exam.id, studentId, schoolId) as { id: string } | undefined;
  if (attendee) return;

  if (!exam.course_id) {
    throw new AppError("Student is not an attendee for this exam", 403);
  }

  const enrollment = db
    .prepare(
      `SELECT id
       FROM enrollments
       WHERE student_id = ?
         AND course_id = ?
         AND school_id = ?
         AND status = 'active'`,
    )
    .get(studentId, exam.course_id, schoolId) as { id: string } | undefined;
  if (!enrollment) {
    throw new AppError("Student is not actively enrolled for this exam", 403);
  }

  upsertExamAttendee(exam.id, studentId, schoolId);
}

export function assertActiveStudentInSchool(studentId: string, schoolId: string) {
  const student = db
    .prepare("SELECT id FROM students WHERE id = ? AND school_id = ? AND status = 'active'")
    .get(studentId, schoolId) as { id: string } | undefined;
  if (!student) {
    throw new AppError("Student not found", 404);
  }
}

export function assertStudentEnrolledForExamCourse(
  exam: ExamAccessRow,
  studentId: string,
  schoolId: string,
) {
  if (!exam.course_id) return;
  const enrollment = db
    .prepare(
      `SELECT id
       FROM enrollments
       WHERE student_id = ?
         AND course_id = ?
         AND school_id = ?
         AND status = 'active'`,
    )
    .get(studentId, exam.course_id, schoolId) as { id: string } | undefined;
  if (!enrollment) {
    throw new AppError("Student is not actively enrolled for this exam", 403);
  }
}

export function upsertExamAttendee(
  examId: string,
  studentId: string,
  schoolId: string,
  options: {
    attendance_status?: "registered" | "checked_in" | "absent" | "excused";
    seat_number?: string | null;
    room?: string | null;
    notes?: string | null;
  } = {},
) {
  db.prepare(
    `INSERT INTO exam_attendees (
       id, exam_id, student_id, attendance_status, seat_number, room, notes,
       school_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(exam_id, student_id, school_id)
     DO UPDATE SET
       attendance_status = excluded.attendance_status,
       seat_number = excluded.seat_number,
       room = excluded.room,
       notes = excluded.notes,
       updated_at = CURRENT_TIMESTAMP`,
  ).run(
    `${examId}:${studentId}`,
    examId,
    studentId,
    options.attendance_status ?? "registered",
    options.seat_number ?? null,
    options.room ?? null,
    options.notes ?? null,
    schoolId,
  );
}

export function seedExamAttendeesFromEnrollments(
  examId: string,
  courseId: string | null | undefined,
  schoolId: string,
): number {
  if (!courseId) return 0;
  const students = db
    .prepare(
      `SELECT student_id
       FROM enrollments
       WHERE course_id = ?
         AND school_id = ?
         AND status = 'active'`,
    )
    .all(courseId, schoolId) as { student_id: string }[];

  const insertMany = db.transaction((rows: { student_id: string }[]) => {
    for (const row of rows) {
      upsertExamAttendee(examId, row.student_id, schoolId);
    }
  });
  insertMany(students);
  return students.length;
}

export function getManageableExamResult(
  user: AuthUser,
  resultId: string,
): ExamResultAccessRow | undefined {
  const schoolId = requireExamSchoolId(user);
  if (user.role === "admin") {
    return db
      .prepare(
        `SELECT id, exam_id, student_id,
                COALESCE(publish_status, 'published') AS publish_status
         FROM exam_results
         WHERE id = ? AND school_id = ?`,
      )
      .get(resultId, schoolId) as ExamResultAccessRow | undefined;
  }

  if (user.role === "teacher") {
    return db
      .prepare(
        `SELECT er.id, er.exam_id, er.student_id,
                COALESCE(er.publish_status, 'published') AS publish_status
         FROM exam_results er
         INNER JOIN exams e
           ON e.id = er.exam_id
          AND e.school_id = er.school_id
         LEFT JOIN courses c
           ON c.id = e.course_id
          AND c.school_id = e.school_id
         WHERE er.id = ?
           AND er.school_id = ?
           AND (c.teacher_id = ? OR e.invigilator_id = ?)`,
      )
      .get(resultId, schoolId, user.id, user.id) as
      | ExamResultAccessRow
      | undefined;
  }

  return undefined;
}
