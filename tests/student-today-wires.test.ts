import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentTodayRouter from "../backend/routes/student/today";
import type { StudentScheduleDay } from "../shared/student-schedule";
import type {
  StudentTodayClass,
  StudentTodayDashboard,
  StudentTodayDeadline,
} from "../shared/student-today";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-today-wires";
const OTHER_SCHOOL = "test-student-today-wires-other";
const TEST_SCHOOLS = [SCHOOL, OTHER_SCHOOL] as const;

let app: ReturnType<typeof buildApp>;

const scheduleDays: StudentScheduleDay[] = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

function seedSchool(id: string) {
  db.prepare(
    `INSERT OR IGNORE INTO schools (
       id,
       name,
       slug,
       tenant_type,
       plan,
       status,
       admin_email
     ) VALUES (?, ?, ?, 'school', 'starter', 'active', ?)`,
  ).run(id, id, id, `${id}@example.com`);
}

function cleanStudentTodayTables() {
  db.prepare(
    `DELETE FROM call_sessions
     WHERE thread_id IN (
       SELECT id FROM message_threads WHERE school_id IN (?, ?)
     )`,
  ).run(SCHOOL, OTHER_SCHOOL);
  db.prepare(
    `DELETE FROM message_thread_participants
     WHERE thread_id IN (
       SELECT id FROM message_threads WHERE school_id IN (?, ?)
     )`,
  ).run(SCHOOL, OTHER_SCHOOL);
  db.prepare("DELETE FROM message_threads WHERE school_id IN (?, ?)").run(SCHOOL, OTHER_SCHOOL);
  db.prepare(
    `DELETE FROM session_registry
     WHERE user_id IN (
       SELECT id FROM users WHERE school_id IN (?, ?)
     )`,
  ).run(SCHOOL, OTHER_SCHOOL);
  db.prepare(
    `DELETE FROM oauth_handoffs
     WHERE user_id IN (
       SELECT id FROM users WHERE school_id IN (?, ?)
     )`,
  ).run(SCHOOL, OTHER_SCHOOL);
  db.prepare("DELETE FROM role_footer_saved_items WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
  db.prepare("DELETE FROM role_footer_app_preferences WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
  db.prepare(
    `DELETE FROM messages
     WHERE school_id IN (?, ?)
        OR sender_id IN (
          SELECT id FROM users WHERE school_id IN (?, ?)
        )
        OR receiver_id IN (
          SELECT id FROM users WHERE school_id IN (?, ?)
        )`,
  ).run(SCHOOL, OTHER_SCHOOL, SCHOOL, OTHER_SCHOOL, SCHOOL, OTHER_SCHOOL);

  for (const schoolId of TEST_SCHOOLS) {
    db.prepare("DELETE FROM uploaded_files WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM notifications WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM audit_logs WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM exam_attendees WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM exams WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM submissions WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM assignments WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM grades WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM attendance WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM timetable_slots WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM enrollments WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM courses WHERE school_id = ?").run(schoolId);
  }

  for (const schoolId of TEST_SCHOOLS) {
    db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
  }
}

function createStudentWorkspace(
  email: string,
  options: {
    schoolId?: string;
    name?: string;
    seedStudent?: boolean;
    studentStatus?: "active" | "inactive" | "graduated" | "transferred";
  } = {},
) {
  const schoolId = options.schoolId ?? SCHOOL;
  const name = options.name ?? "Today Student";
  seedSchool(schoolId);
  const user = createTestUser({
    role: "student",
    school_id: schoolId,
    email,
    name,
  });
  const studentId = uuidv4();

  if (options.seedStudent ?? true) {
    db.prepare(
      `INSERT INTO students (
         id,
         name,
         email,
         grade,
         status,
         school_id
       ) VALUES (?, ?, ?, 'Grade 10', ?, ?)`,
    ).run(studentId, name, email, options.studentStatus ?? "active", schoolId);
  }

  return { user, studentId };
}

function createSchoolUser(role: "admin" | "teacher", schoolId = SCHOOL) {
  seedSchool(schoolId);
  return createTestUser({
    role,
    school_id: schoolId,
    email: `${role}-${uuidv4()}@example.com`,
    name: `${role} user`,
  });
}

function seedCourse({
  schoolId = SCHOOL,
  teacherId,
  name = "Today Algebra",
}: {
  schoolId?: string;
  teacherId: string | null;
  name?: string;
}) {
  seedSchool(schoolId);
  const id = uuidv4();
  db.prepare(
    `INSERT INTO courses (
       id,
       name,
       code,
       teacher_id,
       description,
       credits,
       status,
       school_id
     ) VALUES (?, ?, ?, ?, 'Today course', 3, 'active', ?)`,
  ).run(id, name, `TOD-${id.slice(0, 8)}`, teacherId, schoolId);
  return id;
}

function enrollStudent({
  studentId,
  courseId,
  schoolId = SCHOOL,
  status = "active",
}: {
  studentId: string;
  courseId: string;
  schoolId?: string;
  status?: "active" | "completed" | "dropped" | "suspended";
}) {
  db.prepare(
    `INSERT INTO enrollments (
       id,
       student_id,
       course_id,
       enrollment_date,
       status,
       school_id
     ) VALUES (?, ?, ?, '2026-01-10', ?, ?)`,
  ).run(uuidv4(), studentId, courseId, status, schoolId);
}

function dateOffset(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function todayScheduleDay(): StudentScheduleDay {
  return scheduleDays[new Date().getDay()];
}

function nextScheduleDay(): StudentScheduleDay {
  return scheduleDays[(new Date().getDay() + 1) % scheduleDays.length];
}

function seedAssignment({
  schoolId = SCHOOL,
  courseId,
  title,
  dueDate,
  status = "active",
}: {
  schoolId?: string;
  courseId: string;
  title: string;
  dueDate: string | null;
  status?: "active" | "closed" | "draft";
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO assignments (
       id,
       course_id,
       title,
       description,
       due_date,
       max_score,
       status,
       school_id
     ) VALUES (?, ?, ?, 'Today assignment', ?, 100, ?, ?)`,
  ).run(id, courseId, title, dueDate, status, schoolId);
  return id;
}

function seedSubmission({
  schoolId = SCHOOL,
  assignmentId,
  studentId,
  status = "submitted",
}: {
  schoolId?: string;
  assignmentId: string;
  studentId: string;
  status?: "submitted" | "graded" | "returned" | "late";
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO submissions (
       id,
       assignment_id,
       student_id,
       file_url,
       text_content,
       submitted_at,
       status,
       school_id
     ) VALUES (?, ?, ?, NULL, 'Submitted text', ?, ?, ?)`,
  ).run(id, assignmentId, studentId, new Date().toISOString(), status, schoolId);
  return id;
}

function seedGrade({
  schoolId = SCHOOL,
  studentId,
  courseId,
  score,
  publishStatus = "published",
}: {
  schoolId?: string;
  studentId: string;
  courseId: string;
  score: number;
  publishStatus?: "draft" | "published" | "finalized" | null;
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO grades (
       id,
       student_id,
       course_id,
       grade,
       score,
       weight,
       publish_status,
       school_id
     ) VALUES (?, ?, ?, 'A', ?, 1, ?, ?)`,
  ).run(id, studentId, courseId, score, publishStatus, schoolId);
  return id;
}

function seedAttendance({
  schoolId = SCHOOL,
  studentId,
  status,
}: {
  schoolId?: string;
  studentId: string;
  status: "present" | "absent" | "late" | "excused";
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO attendance (
       id,
       student_id,
       date,
       status,
       school_id
     ) VALUES (?, ?, ?, ?, ?)`,
  ).run(id, studentId, dateOffset(-1), status, schoolId);
  return id;
}

function seedSlot({
  schoolId = SCHOOL,
  courseId,
  teacherId,
  dayOfWeek,
  period,
  room = "Room 201",
  startTime,
  endTime,
}: {
  schoolId?: string;
  courseId: string | null;
  teacherId: string | null;
  dayOfWeek: StudentScheduleDay;
  period: number;
  room?: string | null;
  startTime: string;
  endTime: string;
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO timetable_slots (
       id,
       course_id,
       teacher_id,
       room,
       day_of_week,
       period,
       start_time,
       end_time,
       school_id,
       created_at,
       updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    courseId,
    teacherId,
    room,
    dayOfWeek,
    period,
    startTime,
    endTime,
    schoolId,
    "2026-02-01T10:00:00.000Z",
    "2026-02-02T10:00:00.000Z",
  );
  return id;
}

function seedExam({
  schoolId = SCHOOL,
  courseId,
  title,
  date,
  status = "scheduled",
}: {
  schoolId?: string;
  courseId: string | null;
  title: string;
  date: string;
  status?: "scheduled" | "ongoing" | "completed" | "cancelled" | "postponed";
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO exams (
       id,
       title,
       course_id,
       exam_type,
       date,
       start_time,
       end_time,
       room,
       max_marks,
       passing_marks,
       status,
       instructions,
       school_id
     ) VALUES (?, ?, ?, 'midterm', ?, '09:00', '10:00', 'Exam Room', 100, 50, ?, 'Today exam', ?)`,
  ).run(id, title, courseId, date, status, schoolId);
  return id;
}

function seedMessage({
  schoolId = SCHOOL,
  senderId,
  receiverId,
  read = 0,
}: {
  schoolId?: string;
  senderId: string;
  receiverId: string;
  read?: number;
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO messages (
       id,
       sender_id,
       receiver_id,
       subject,
       content,
       read,
       school_id
     ) VALUES (?, ?, ?, 'Today message', 'Message body', ?, ?)`,
  ).run(id, senderId, receiverId, read, schoolId);
  return id;
}

describe("student today wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/student/today",
      router: studentTodayRouter,
    });
  });

  afterEach(() => {
    cleanStudentTodayTables();
  });

  it("aggregates only the signed-in active student's school-scoped command center data", async () => {
    cleanStudentTodayTables();
    const { user, studentId } = createStudentWorkspace(`today-primary-${uuidv4()}@example.com`, {
      name: "Primary Today Student",
    });
    const { studentId: otherStudentId } = createStudentWorkspace(
      `today-other-${uuidv4()}@example.com`,
      { name: "Other Today Student" },
    );
    const { user: otherSchoolStudentUser, studentId: otherSchoolStudentId } =
      createStudentWorkspace(`today-other-school-${uuidv4()}@example.com`, {
        schoolId: OTHER_SCHOOL,
        name: "Other School Today Student",
      });
    const teacher = createSchoolUser("teacher");
    const otherSchoolTeacher = createSchoolUser("teacher", OTHER_SCHOOL);
    const activeCourseId = seedCourse({
      teacherId: teacher.id,
      name: "Active Today Algebra",
    });
    const droppedCourseId = seedCourse({
      teacherId: teacher.id,
      name: "Dropped Today History",
    });
    const otherStudentCourseId = seedCourse({
      teacherId: teacher.id,
      name: "Other Student Today Science",
    });
    const otherSchoolCourseId = seedCourse({
      schoolId: OTHER_SCHOOL,
      teacherId: otherSchoolTeacher.id,
      name: "Other School Today Literature",
    });

    enrollStudent({ studentId, courseId: activeCourseId });
    enrollStudent({ studentId, courseId: droppedCourseId, status: "dropped" });
    enrollStudent({ studentId: otherStudentId, courseId: otherStudentCourseId });
    enrollStudent({
      schoolId: OTHER_SCHOOL,
      studentId: otherSchoolStudentId,
      courseId: otherSchoolCourseId,
    });

    const futureAssignmentId = seedAssignment({
      courseId: activeCourseId,
      title: "Future active assignment",
      dueDate: dateOffset(3),
    });
    seedAssignment({
      courseId: activeCourseId,
      title: "Overdue active assignment",
      dueDate: dateOffset(-2),
    });
    const submittedAssignmentId = seedAssignment({
      courseId: activeCourseId,
      title: "Submitted active assignment",
      dueDate: dateOffset(1),
    });
    seedSubmission({
      assignmentId: submittedAssignmentId,
      studentId,
    });
    seedAssignment({
      courseId: activeCourseId,
      title: "Hidden draft assignment",
      dueDate: dateOffset(2),
      status: "draft",
    });
    seedAssignment({
      courseId: droppedCourseId,
      title: "Dropped course assignment",
      dueDate: dateOffset(2),
    });
    seedAssignment({
      courseId: otherStudentCourseId,
      title: "Other student assignment",
      dueDate: dateOffset(2),
    });
    seedAssignment({
      schoolId: OTHER_SCHOOL,
      courseId: otherSchoolCourseId,
      title: "Other school assignment",
      dueDate: dateOffset(2),
    });

    seedGrade({ studentId, courseId: activeCourseId, score: 80 });
    seedGrade({
      studentId,
      courseId: activeCourseId,
      score: 90,
      publishStatus: "finalized",
    });
    seedGrade({
      studentId,
      courseId: activeCourseId,
      score: 100,
      publishStatus: "draft",
    });
    seedGrade({
      studentId: otherStudentId,
      courseId: otherStudentCourseId,
      score: 100,
    });
    seedGrade({
      schoolId: OTHER_SCHOOL,
      studentId: otherSchoolStudentId,
      courseId: otherSchoolCourseId,
      score: 100,
    });

    seedAttendance({ studentId, status: "present" });
    seedAttendance({ studentId, status: "absent" });
    seedAttendance({ studentId: otherStudentId, status: "present" });
    seedAttendance({
      schoolId: OTHER_SCHOOL,
      studentId: otherSchoolStudentId,
      status: "present",
    });

    const todaySlotId = seedSlot({
      courseId: activeCourseId,
      teacherId: teacher.id,
      dayOfWeek: todayScheduleDay(),
      period: 1,
      startTime: "08:00",
      endTime: "08:45",
    });
    seedSlot({
      courseId: activeCourseId,
      teacherId: teacher.id,
      dayOfWeek: nextScheduleDay(),
      period: 2,
      startTime: "09:00",
      endTime: "09:45",
    });
    seedSlot({
      courseId: droppedCourseId,
      teacherId: teacher.id,
      dayOfWeek: todayScheduleDay(),
      period: 3,
      startTime: "10:00",
      endTime: "10:45",
    });
    seedSlot({
      schoolId: OTHER_SCHOOL,
      courseId: otherSchoolCourseId,
      teacherId: otherSchoolTeacher.id,
      dayOfWeek: todayScheduleDay(),
      period: 1,
      startTime: "08:00",
      endTime: "08:45",
    });

    seedMessage({ senderId: teacher.id, receiverId: user.id, read: 0 });
    seedMessage({ senderId: teacher.id, receiverId: user.id, read: 1 });
    seedMessage({ senderId: user.id, receiverId: teacher.id, read: 0 });
    const otherStudentUser = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `today-message-other-${uuidv4()}@example.com`,
      name: "Other Message User",
    });
    seedMessage({ senderId: teacher.id, receiverId: otherStudentUser.id });
    seedMessage({
      schoolId: OTHER_SCHOOL,
      senderId: otherSchoolTeacher.id,
      receiverId: otherSchoolStudentUser.id,
    });

    const examId = seedExam({
      courseId: activeCourseId,
      title: "Upcoming active exam",
      date: dateOffset(5),
    });
    seedExam({
      courseId: activeCourseId,
      title: "Completed active exam",
      date: dateOffset(6),
      status: "completed",
    });
    seedExam({
      courseId: activeCourseId,
      title: "Cancelled active exam",
      date: dateOffset(7),
      status: "cancelled",
    });
    seedExam({
      courseId: droppedCourseId,
      title: "Dropped course exam",
      date: dateOffset(5),
    });
    seedExam({
      schoolId: OTHER_SCHOOL,
      courseId: otherSchoolCourseId,
      title: "Other school exam",
      date: dateOffset(5),
    });

    const res = await request(app)
      .get("/api/student/today")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    const dashboard = (res.body as { data: StudentTodayDashboard }).data;
    expect(dashboard.profile).toEqual({
      student_id: studentId,
      name: "Primary Today Student",
      grade: "Grade 10",
      school_id: SCHOOL,
    });
    expect(dashboard.summary).toEqual({
      pending_assignments: 2,
      overdue_assignments: 1,
      unread_messages: 1,
      today_classes: 1,
      upcoming_exams_30d: 1,
      average_score: 85,
      attendance_rate: 50,
    });
    expect(dashboard.today_classes).toHaveLength(1);
    const todayClass = dashboard.today_classes[0] as StudentTodayClass;
    expect(todayClass).toEqual(
      expect.objectContaining({
        id: todaySlotId,
        course_id: activeCourseId,
        course_name: "Active Today Algebra",
        teacher_id: teacher.id,
        teacher_name: "teacher user",
        room: "Room 201",
        day_of_week: todayScheduleDay(),
        period: 1,
        start_time: "08:00",
        end_time: "08:45",
      }),
    );

    const deadlines = dashboard.upcoming_deadlines as StudentTodayDeadline[];
    expect(deadlines.map((deadline) => deadline.id)).toEqual([futureAssignmentId, examId]);
    expect(deadlines[0]).toEqual(
      expect.objectContaining({
        id: futureAssignmentId,
        type: "assignment",
        title: "Future active assignment",
        course_name: "Active Today Algebra",
        days_left: 3,
      }),
    );
    expect(deadlines[1]).toEqual(
      expect.objectContaining({
        id: examId,
        type: "exam",
        title: "Upcoming active exam",
        course_name: "Active Today Algebra",
        days_left: 5,
      }),
    );
  });

  it("returns truthful empty dashboards for missing inactive or unrecorded active student profiles", async () => {
    cleanStudentTodayTables();
    const missingProfile = createStudentWorkspace(`today-missing-${uuidv4()}@example.com`, {
      seedStudent: false,
    });
    const inactiveProfile = createStudentWorkspace(`today-inactive-${uuidv4()}@example.com`, {
      studentStatus: "inactive",
    });
    const unrecordedProfile = createStudentWorkspace(`today-empty-${uuidv4()}@example.com`, {
      name: "Empty Today Student",
    });
    const teacher = createSchoolUser("teacher");
    const inactiveCourseId = seedCourse({
      teacherId: teacher.id,
      name: "Inactive Hidden Course",
    });
    enrollStudent({
      studentId: inactiveProfile.studentId,
      courseId: inactiveCourseId,
    });
    seedAssignment({
      courseId: inactiveCourseId,
      title: "Inactive hidden assignment",
      dueDate: dateOffset(1),
    });

    const missingRes = await request(app)
      .get("/api/student/today")
      .set("Authorization", `Bearer ${missingProfile.user.token}`);
    expect(missingRes.status).toBe(200);
    const missingDashboard = (missingRes.body as { data: StudentTodayDashboard }).data;
    expect(missingDashboard.profile).toBeNull();
    expect(missingDashboard.summary).toEqual({
      pending_assignments: 0,
      overdue_assignments: 0,
      unread_messages: 0,
      today_classes: 0,
      upcoming_exams_30d: 0,
      average_score: null,
      attendance_rate: 100,
    });
    expect(missingDashboard.today_classes).toEqual([]);
    expect(missingDashboard.upcoming_deadlines).toEqual([]);

    const inactiveRes = await request(app)
      .get("/api/student/today")
      .set("Authorization", `Bearer ${inactiveProfile.user.token}`);
    expect(inactiveRes.status).toBe(200);
    const inactiveDashboard = (inactiveRes.body as { data: StudentTodayDashboard }).data;
    expect(inactiveDashboard.profile).toBeNull();
    expect(inactiveDashboard.summary.pending_assignments).toBe(0);

    const unrecordedRes = await request(app)
      .get("/api/student/today")
      .set("Authorization", `Bearer ${unrecordedProfile.user.token}`);
    expect(unrecordedRes.status).toBe(200);
    const unrecordedDashboard = (unrecordedRes.body as { data: StudentTodayDashboard }).data;
    expect(unrecordedDashboard.profile).toEqual({
      student_id: unrecordedProfile.studentId,
      name: "Empty Today Student",
      grade: "Grade 10",
      school_id: SCHOOL,
    });
    expect(unrecordedDashboard.summary).toEqual({
      pending_assignments: 0,
      overdue_assignments: 0,
      unread_messages: 0,
      today_classes: 0,
      upcoming_exams_30d: 0,
      average_score: null,
      attendance_rate: 100,
    });
  });

  it("rejects query filters and enforces student-only access", async () => {
    cleanStudentTodayTables();
    const { user } = createStudentWorkspace(`today-validation-${uuidv4()}@example.com`);
    const admin = createSchoolUser("admin");

    const studentIdFilterRes = await request(app)
      .get("/api/student/today?student_id=someone-else")
      .set("Authorization", `Bearer ${user.token}`);
    expect(studentIdFilterRes.status).toBe(400);

    const includeFilterRes = await request(app)
      .get("/api/student/today?include=assignments")
      .set("Authorization", `Bearer ${user.token}`);
    expect(includeFilterRes.status).toBe(400);

    const unsupportedBodyRes = await request(app)
      .get("/api/student/today")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ include: "assignments" });
    expect(unsupportedBodyRes.status).toBe(400);

    const adminRes = await request(app)
      .get("/api/student/today")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(403);
  });
});
