import { type Response, Router } from "express";
import type { StudentScheduleDay } from "../../../shared/student-schedule";
import type {
  StudentTodayClass,
  StudentTodayDashboard,
  StudentTodayDeadline,
  StudentTodayProfile,
  StudentTodayResponse,
  StudentTodaySummary,
} from "../../../shared/student-today";
import { qAll, qGet } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  type AttendanceStatusRow,
  calculateAttendanceSummary,
} from "../../services/attendance-access";
import { VISIBLE_GRADE_SQL } from "../../services/gradebook";
import { catchAsync } from "../../utils/error-handler";
import {
  type ActiveStudentIdentity,
  getActiveStudentIdentity,
  requireStudentSchoolId,
} from "../../utils/student-identity";
import { studentTodayQuerySchema } from "../../validations";

interface AssignmentDeadlineRow {
  id: string;
  title: string;
  course_name: string | null;
  due_date: string | null;
  submission_status: string | null;
}

interface ExamDeadlineRow {
  id: string;
  title: string;
  course_name: string | null;
  date: string;
  start_time: string;
  status: "scheduled" | "ongoing" | "completed" | "cancelled" | "postponed";
}

interface GradeAverageRow {
  average_score: number | null;
  score_count: number;
}

interface CountRow {
  count: number;
}

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

const emptySummary: StudentTodaySummary = {
  pending_assignments: 0,
  overdue_assignments: 0,
  unread_messages: 0,
  today_classes: 0,
  upcoming_exams_30d: 0,
  average_score: null,
  attendance_rate: 100,
};

const studentScheduleDays: StudentScheduleDay[] = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];
const MS_PER_DAY = 86_400_000;

function currentScheduleDay(now: Date): StudentScheduleDay {
  return studentScheduleDays[now.getDay()];
}

function isDateOnly(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function parseDate(value: string, endOfDateOnly = false): Date | null {
  const date = isDateOnly(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  if (endOfDateOnly && isDateOnly(value)) {
    date.setHours(23, 59, 59, 999);
  }
  return date;
}

function calendarDayIndex(year: number, monthIndex: number, day: number): number {
  return Math.floor(Date.UTC(year, monthIndex, day) / MS_PER_DAY);
}

function dateOnlyCalendarDayIndex(value: string): number | null {
  const [yearText, monthText, dayText] = value.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(year, month - 1, day);

  if (
    !(Number.isInteger(year) && Number.isInteger(month) && Number.isInteger(day)) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return calendarDayIndex(year, month - 1, day);
}

function localCalendarDayIndex(date: Date): number {
  return calendarDayIndex(date.getFullYear(), date.getMonth(), date.getDate());
}

function daysUntil(value: string, now: Date): number | null {
  if (isDateOnly(value)) {
    const dueDay = dateOnlyCalendarDayIndex(value);
    return dueDay === null ? null : dueDay - localCalendarDayIndex(now);
  }

  const date = parseDate(value, true);
  if (!date) return null;
  return Math.ceil((date.getTime() - now.getTime()) / MS_PER_DAY);
}

function isOverdue(value: string | null, now: Date): boolean {
  if (!value) return false;
  const dueDate = parseDate(value, true);
  return dueDate ? dueDate.getTime() < now.getTime() : false;
}

function buildEmptyDashboard(
  generatedAt: string,
  profile: StudentTodayProfile | null,
): StudentTodayDashboard {
  return {
    generated_at: generatedAt,
    profile,
    summary: emptySummary,
    today_classes: [],
    upcoming_deadlines: [],
  };
}

function buildAssignmentDeadlines(
  assignments: AssignmentDeadlineRow[],
  now: Date,
): StudentTodayDeadline[] {
  return assignments
    .filter((assignment) => assignment.submission_status === null)
    .map((assignment) => {
      if (!assignment.due_date) return null;
      const daysLeft = daysUntil(assignment.due_date, now);
      if (daysLeft === null || daysLeft < 0) return null;
      return {
        id: assignment.id,
        type: "assignment" as const,
        title: assignment.title,
        course_name: assignment.course_name,
        due_at: assignment.due_date,
        days_left: daysLeft,
      };
    })
    .filter((deadline): deadline is StudentTodayDeadline => deadline !== null);
}

function isUpcomingExam(exam: ExamDeadlineRow, now: Date, maxDays: number): boolean {
  if (exam.status === "cancelled" || exam.status === "completed") {
    return false;
  }
  const daysLeft = daysUntil(exam.date, now);
  return daysLeft !== null && daysLeft >= 0 && daysLeft <= maxDays;
}

function buildExamDeadlines(exams: ExamDeadlineRow[], now: Date): StudentTodayDeadline[] {
  return exams
    .filter((exam) => isUpcomingExam(exam, now, 14))
    .map((exam) => ({
      id: exam.id,
      type: "exam" as const,
      title: exam.title,
      course_name: exam.course_name,
      due_at: exam.date,
      days_left: daysUntil(exam.date, now) ?? 0,
    }));
}

function buildStudentTodayProfile(student: ActiveStudentIdentity): StudentTodayProfile {
  return {
    student_id: student.id,
    name: student.name,
    grade: student.grade,
    school_id: student.school_id,
  };
}

function buildUpcomingDeadlines(
  assignments: AssignmentDeadlineRow[],
  exams: ExamDeadlineRow[],
  now: Date,
): StudentTodayDeadline[] {
  return [...buildAssignmentDeadlines(assignments, now), ...buildExamDeadlines(exams, now)]
    .sort((left, right) => {
      if (left.days_left !== right.days_left) {
        return left.days_left - right.days_left;
      }
      return left.title.localeCompare(right.title);
    })
    .slice(0, 5);
}

async function getTodayClasses(
  schoolId: string,
  studentId: string,
  day: StudentScheduleDay,
): Promise<StudentTodayClass[]> {
  return qAll<StudentTodayClass>(
    `SELECT tt.id,
              tt.course_id,
              c.name AS course_name,
              tt.teacher_id,
              u.name AS teacher_name,
              tt.room,
              tt.day_of_week,
              tt.period,
              tt.start_time,
              tt.end_time
       FROM timetable_slots tt
       INNER JOIN courses c
         ON c.id = tt.course_id
        AND c.school_id = tt.school_id
       LEFT JOIN users u
         ON u.id = tt.teacher_id
        AND u.school_id = tt.school_id
       WHERE tt.school_id = ?
         AND tt.day_of_week = ?
         AND EXISTS (
           SELECT 1
           FROM enrollments e
           WHERE e.course_id = tt.course_id
             AND e.school_id = tt.school_id
             AND e.student_id = ?
             AND e.status = 'active'
         )
       ORDER BY tt.period ASC, tt.start_time ASC, tt.id ASC`,
    [schoolId, day, studentId],
  );
}

async function getAccessibleAssignments(
  schoolId: string,
  studentId: string,
): Promise<AssignmentDeadlineRow[]> {
  return qAll<AssignmentDeadlineRow>(
    `SELECT a.id,
              a.title,
              c.name AS course_name,
              a.due_date,
              sub.status AS submission_status
       FROM assignments a
       INNER JOIN courses c
         ON c.id = a.course_id
        AND c.school_id = a.school_id
       INNER JOIN enrollments e
         ON e.course_id = a.course_id
        AND e.student_id = ?
        AND e.school_id = a.school_id
        AND e.status = 'active'
       LEFT JOIN submissions sub
         ON sub.id = (
           SELECT sub2.id
           FROM submissions sub2
           WHERE sub2.assignment_id = a.id
             AND sub2.student_id = e.student_id
             AND sub2.school_id = a.school_id
           ORDER BY sub2.submitted_at DESC, sub2.id DESC
           LIMIT 1
         )
       WHERE a.school_id = ?
         AND a.status != 'draft'
       ORDER BY a.due_date ASC, a.id ASC`,
    [studentId, schoolId],
  );
}

async function getAccessibleExams(schoolId: string, studentId: string): Promise<ExamDeadlineRow[]> {
  return qAll<ExamDeadlineRow>(
    `SELECT e.id,
              e.title,
              c.name AS course_name,
              e.date,
              e.start_time,
              e.status
       FROM exams e
       LEFT JOIN courses c
         ON c.id = e.course_id
        AND c.school_id = e.school_id
       WHERE e.school_id = ?
         AND (
           EXISTS (
             SELECT 1
             FROM exam_attendees ea
             WHERE ea.exam_id = e.id
               AND ea.student_id = ?
               AND ea.school_id = e.school_id
               AND ea.attendance_status != 'excused'
           )
           OR (
             e.course_id IS NOT NULL
             AND NOT EXISTS (
               SELECT 1
               FROM exam_attendees existing
               WHERE existing.exam_id = e.id
                 AND existing.school_id = e.school_id
             )
             AND EXISTS (
               SELECT 1
               FROM enrollments en
               WHERE en.course_id = e.course_id
                 AND en.school_id = e.school_id
                 AND en.student_id = ?
                 AND en.status = 'active'
             )
         )
       )
       ORDER BY e.date ASC, e.start_time ASC, e.id ASC`,
    [schoolId, studentId, studentId],
  );
}

async function getAttendanceRate(schoolId: string, studentId: string): Promise<number> {
  const rows = await qAll<AttendanceStatusRow>(
    `SELECT status
       FROM attendance
       WHERE student_id = ?
         AND school_id = ?`,
    [studentId, schoolId],
  );

  return calculateAttendanceSummary(rows).rate;
}

async function getAverageScore(schoolId: string, studentId: string): Promise<number | null> {
  const row = await qGet<GradeAverageRow>(
    `SELECT AVG(g.score) AS average_score,
              COUNT(g.score) AS score_count
       FROM grades g
       WHERE g.student_id = ?
         AND g.school_id = ?
         AND g.score IS NOT NULL
         AND ${VISIBLE_GRADE_SQL}`,
    [studentId, schoolId],
  );

  return row && row.score_count > 0 && row.average_score !== null
    ? Math.round(row.average_score)
    : null;
}

async function getUnreadMessageCount(schoolId: string, userId: string): Promise<number> {
  const row = await qGet<CountRow>(
    `SELECT COUNT(*) AS count
       FROM messages
       WHERE receiver_id = ?
         AND school_id = ?
         AND read = 0`,
    [userId, schoolId],
  );

  return row?.count ?? 0;
}

async function buildStudentTodayDashboard({
  schoolId,
  userId,
  student,
  generatedAt,
  now,
}: {
  schoolId: string;
  userId: string;
  student: ActiveStudentIdentity;
  generatedAt: string;
  now: Date;
}): Promise<StudentTodayDashboard> {
  const [assignments, exams, todayClasses, unreadMessages, averageScore, attendanceRate] =
    await Promise.all([
      getAccessibleAssignments(schoolId, student.id),
      getAccessibleExams(schoolId, student.id),
      getTodayClasses(schoolId, student.id, currentScheduleDay(now)),
      getUnreadMessageCount(schoolId, userId),
      getAverageScore(schoolId, student.id),
      getAttendanceRate(schoolId, student.id),
    ]);
  const pendingAssignments = assignments.filter(
    (assignment) => assignment.submission_status === null,
  );
  const summary: StudentTodaySummary = {
    pending_assignments: pendingAssignments.length,
    overdue_assignments: pendingAssignments.filter((assignment) =>
      isOverdue(assignment.due_date, now),
    ).length,
    unread_messages: unreadMessages,
    today_classes: todayClasses.length,
    upcoming_exams_30d: exams.filter((exam) => isUpcomingExam(exam, now, 30)).length,
    average_score: averageScore,
    attendance_rate: attendanceRate,
  };

  return {
    generated_at: generatedAt,
    profile: buildStudentTodayProfile(student),
    summary,
    today_classes: todayClasses,
    upcoming_deadlines: buildUpcomingDeadlines(assignments, exams, now),
  };
}

router.get(
  "/",
  validate(studentTodayQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentTodayResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const generatedAt = new Date().toISOString();
    const now = new Date(generatedAt);
    const student = await getActiveStudentIdentity(req);

    if (!student) {
      res.json({
        status: "success",
        data: buildEmptyDashboard(generatedAt, null),
      });
      return;
    }

    const data = await buildStudentTodayDashboard({
      schoolId,
      userId: req.user.id,
      student,
      generatedAt,
      now,
    });
    res.json({ status: "success", data });
  }),
);

export default router;
