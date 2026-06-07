import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import academicYearsRouter from "../backend/routes/academic-years";
import idCardsRouter from "../backend/routes/id-cards";
import parentAchievementsRouter from "../backend/routes/parent/achievements";
import parentAssignmentsRouter from "../backend/routes/parent/assignments";
import parentBehaviorRouter from "../backend/routes/parent/behavior";
import parentChildrenRouter from "../backend/routes/parent/children";
import parentEventsRouter from "../backend/routes/parent/events";
import parentExamsRouter from "../backend/routes/parent/exams";
import parentFeesRouter from "../backend/routes/parent/fees";
import parentHealthRouter from "../backend/routes/parent/health";
import parentScheduleRouter from "../backend/routes/parent/schedule";
import parentTransportRouter from "../backend/routes/parent/transport";
import studentAssignmentsRouter from "../backend/routes/student/assignments";
import teacherAssignmentsRouter from "../backend/routes/teacher/assignments";
import teacherSpeedGraderRouter from "../backend/routes/teacher/speed-grader";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-parent-dashboard-school";
const OTHER_SCHOOL = "test-parent-dashboard-school-other";

let app: ReturnType<typeof buildApp>;
let parentToken: string;
let parentEmail: string;
let parentNoChildrenToken: string;
let adminToken: string;
let studentToken: string;
let teacherToken: string;
let childId: string;
let otherStudentId: string;
let reporterId: string;
let courseId: string;
let assignmentId: string;
let routeId: string;
let cardId: string;
let academicYearId: string;

function formatIsoDate(offsetDays: number) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

function todayDayName() {
  return ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][
    new Date().getDay()
  ];
}

function cleanParentDashboardTables() {
  cleanTable("badge_awards", SCHOOL);
  cleanTable("certificates", SCHOOL);
  cleanTable("badges", SCHOOL);
  cleanTable("student_id_cards", SCHOOL);
  cleanTable("academic_years", SCHOOL);
  cleanTable("medical_records", SCHOOL);
  cleanTable("student_transport_assignments", SCHOOL);
  cleanTable("transportation", SCHOOL);
  cleanTable("timetable_slots", SCHOOL);
  cleanTable("exam_results", SCHOOL);
  cleanTable("exam_attendees", SCHOOL);
  cleanTable("exams", SCHOOL);
  cleanTable("payment_transactions", SCHOOL);
  cleanTable("invoices", SCHOOL);
  cleanTable("submission_annotations", SCHOOL);
  cleanTable("submissions", SCHOOL);
  cleanTable("assignments", SCHOOL);
  cleanTable("enrollments", SCHOOL);
  cleanTable("courses", SCHOOL);
  cleanTable("discipline_records", SCHOOL);
  cleanTable("discipline_records", OTHER_SCHOOL);
  cleanTable("school_events", SCHOOL);
  cleanTable("school_events", OTHER_SCHOOL);
  cleanTable("students", SCHOOL);
  cleanTable("students", OTHER_SCHOOL);
  cleanTable("users", SCHOOL);
  cleanTable("users", OTHER_SCHOOL);
}

describe("Parent dashboard data APIs", () => {
  beforeAll(() => {
    cleanParentDashboardTables();

    const parentEventDate = formatIsoDate(30);
    const allEventDate = formatIsoDate(32);
    const studentEventDate = formatIsoDate(31);
    const otherSchoolEventDate = formatIsoDate(33);
    const examDate = formatIsoDate(14);
    const invoiceDueDate = formatIsoDate(10);
    const recentConcernDate = formatIsoDate(-6);
    const recentPositiveDate = formatIsoDate(-3);
    const unrelatedRecordDate = formatIsoDate(-2);

    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: "family@test.edu",
      name: "Parent One",
    });
    parentToken = parent.token;
    parentEmail = parent.email;

    const parentNoChildren = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: "no-children@test.edu",
      name: "Parent Two",
    });
    parentNoChildrenToken = parentNoChildren.token;

    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "teacher@test.edu",
      name: "Teacher Lane",
    });
    reporterId = teacher.id;
    teacherToken = teacher.token;

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: "snapshot-admin@test.edu",
      name: "Snapshot Admin",
    }).token;

    childId = uuidv4();
    otherStudentId = uuidv4();
    courseId = uuidv4();

    db.prepare(
      `INSERT INTO students (
         id, name, email, grade, status, parent_name, parent_email, school_id
       ) VALUES (?, ?, ?, ?, 'active', ?, ?, ?)`,
    ).run(
      childId,
      "Amina ParentChild",
      "amina@test.edu",
      "Grade 6",
      "Parent One",
      parentEmail,
      SCHOOL,
    );

    studentToken = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: "amina@test.edu",
      name: "Amina ParentChild",
    }).token;

    db.prepare(
      `INSERT INTO students (
         id, name, email, grade, status, parent_name, parent_email, school_id
       ) VALUES (?, ?, ?, ?, 'active', ?, ?, ?)`,
    ).run(
      otherStudentId,
      "Other Student",
      "other@test.edu",
      "Grade 7",
      "Other Parent",
      "other-parent@test.edu",
      SCHOOL,
    );

    academicYearId = uuidv4();
    db.prepare(
      `INSERT INTO academic_years (
         id, name, start_date, end_date, is_current, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      academicYearId,
      "2025-2026",
      formatIsoDate(-90),
      formatIsoDate(260),
      1,
      "active",
      SCHOOL,
    );

    cardId = uuidv4();
    db.prepare(
      `INSERT INTO student_id_cards (
         id, student_id, student_name, class_name, photo_url, card_number,
         barcode_data, qr_data, issue_date, expiry_date, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      cardId,
      childId,
      "Amina ParentChild",
      "Class A",
      "/uploads/avatars/amina.png",
      "STU-2026-001",
      null,
      null,
      formatIsoDate(-30),
      formatIsoDate(330),
      "active",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO courses (
         id, name, code, teacher_id, description, credits, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      courseId,
      "Algebra",
      `ALG-${courseId.slice(0, 8)}`,
      reporterId,
      "Foundations",
      3,
      "active",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO enrollments (
         id, student_id, course_id, enrollment_date, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(uuidv4(), childId, courseId, formatIsoDate(-30), "active", SCHOOL);

    const unlinkedCourseId = uuidv4();
    db.prepare(
      `INSERT INTO courses (
         id, name, code, teacher_id, description, credits, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      unlinkedCourseId,
      "World History",
      `HIS-${unlinkedCourseId.slice(0, 8)}`,
      reporterId,
      "Not enrolled by the linked child",
      3,
      "active",
      SCHOOL,
    );

    assignmentId = uuidv4();
    db.prepare(
      `INSERT INTO assignments (
         id, course_id, title, description, due_date, max_score, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      assignmentId,
      courseId,
      "Equation Practice",
      "Practice worksheet",
      formatIsoDate(2),
      100,
      "active",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO submissions (
         id, assignment_id, student_id, file_url, text_content, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      assignmentId,
      childId,
      null,
      "Completed first worksheet",
      "submitted",
      SCHOOL,
    );

    const examId = uuidv4();
    db.prepare(
      `INSERT INTO exams (
         id, title, course_id, exam_type, date, start_time, end_time, room,
         max_marks, passing_marks, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      examId,
      "Algebra Midterm",
      courseId,
      "midterm",
      examDate,
      "10:00",
      "11:00",
      "Room 12",
      100,
      50,
      "scheduled",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO exams (
         id, title, course_id, exam_type, date, start_time, end_time, room,
         max_marks, passing_marks, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      "Unlinked History Exam",
      unlinkedCourseId,
      "quiz",
      examDate,
      "12:00",
      "12:30",
      "Room 20",
      50,
      25,
      "scheduled",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO exam_results (
         id, exam_id, student_id, marks_obtained, grade, remarks, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      examId,
      childId,
      91,
      "A",
      "Strong work",
      "graded",
      SCHOOL,
    );

    const pendingInvoiceId = uuidv4();
    db.prepare(
      `INSERT INTO invoices (
         id, invoice_number, type, student_id, vendor_name, amount, status,
         due_date, description, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      pendingInvoiceId,
      "INV-PARENT-001",
      "sent",
      childId,
      null,
      250,
      "pending",
      invoiceDueDate,
      "Term tuition",
      SCHOOL,
    );

    const paidInvoiceId = uuidv4();
    db.prepare(
      `INSERT INTO invoices (
         id, invoice_number, type, student_id, vendor_name, amount, status,
         due_date, description, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      paidInvoiceId,
      "INV-PARENT-PAID",
      "sent",
      childId,
      null,
      175,
      "paid",
      formatIsoDate(-3),
      "Paid activity fee",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO invoices (
         id, invoice_number, type, student_id, vendor_name, amount, status,
         due_date, description, school_id, deleted_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
    ).run(
      uuidv4(),
      "INV-PARENT-VOIDED",
      "sent",
      childId,
      null,
      999,
      "pending",
      formatIsoDate(7),
      "Voided fee",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO payment_transactions (
         id, invoice_id, student_id, amount, currency, method, status,
         gateway_ref, processed_at, is_autopay, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      paidInvoiceId,
      childId,
      175,
      "USD",
      "card",
      "completed",
      "txn-parent-paid",
      formatIsoDate(-1),
      0,
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO payment_transactions (
         id, invoice_id, student_id, amount, currency, method, status,
         gateway_ref, processed_at, is_autopay, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      null,
      otherStudentId,
      80,
      "USD",
      "cash",
      "completed",
      "txn-other-parent",
      formatIsoDate(-1),
      0,
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO timetable_slots (
         id, course_id, teacher_id, room, day_of_week, period, start_time, end_time, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      courseId,
      reporterId,
      "Room 12",
      todayDayName(),
      1,
      "08:00",
      "08:45",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO medical_records (
         id, student_id, allergies, medications, conditions, immunizations_json,
         emergency_contact, blood_type, last_clinic_visit, notes, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      childId,
      "Peanuts",
      null,
      null,
      JSON.stringify([{ name: "MMR", date: formatIsoDate(-100) }]),
      "Parent One",
      "O+",
      formatIsoDate(-8),
      "Carries allergy card",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO medical_records (
         id, student_id, allergies, medications, conditions, immunizations_json,
         emergency_contact, blood_type, last_clinic_visit, notes, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      otherStudentId,
      "Should not leak",
      null,
      null,
      null,
      "Other Parent",
      null,
      formatIsoDate(-2),
      null,
      SCHOOL,
    );

    routeId = uuidv4();
    db.prepare(
      `INSERT INTO transportation (
         id, route_name, driver_name, driver_phone, vehicle_number, capacity,
         stops, current_latitude, current_longitude, location_accuracy_meters,
         location_source, location_updated_at, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      routeId,
      "North Route",
      "Driver Ray",
      "555-0199",
      "BUS-12",
      32,
      JSON.stringify([
        { label: "Oak Stop", time: "07:15" },
        { label: "Campus", time: "15:25" },
      ]),
      33.5731,
      -7.5898,
      12.5,
      "gps-provider",
      new Date().toISOString(),
      "active",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO student_transport_assignments (
         id, student_id, transport_id, pickup_stop, dropoff_stop,
         pickup_time, dropoff_time, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      childId,
      routeId,
      "Oak Stop",
      "Campus",
      "07:15",
      "15:25",
      "active",
      SCHOOL,
    );

    const badgeId = uuidv4();
    db.prepare(
      `INSERT INTO badges (
         id, name, description, icon, criteria, school_id
       ) VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(badgeId, "Math Star", "Strong math participation", "star", "teacher award", SCHOOL);

    db.prepare(
      `INSERT INTO badge_awards (
         id, badge_id, student_id, awarded_by, note, school_id
       ) VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(uuidv4(), badgeId, childId, reporterId, "Excellent effort", SCHOOL);

    db.prepare(
      `INSERT INTO certificates (
         id, student_id, title, type, issue_date, expiry_date, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      childId,
      "Reading Certificate",
      "achievement",
      formatIsoDate(-1),
      null,
      "active",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO school_events (
         id, title, description, event_type, start_date, end_date, start_time,
         end_time, location, organizer_id, target_audience, is_holiday, color, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      "Family Math Night",
      "Parents are invited to join students for math activities.",
      "academic",
      parentEventDate,
      parentEventDate,
      "18:00",
      "20:00",
      "Main Hall",
      reporterId,
      "parents",
      0,
      "#0F766E",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO school_events (
         id, title, description, event_type, start_date, end_date, start_time,
         end_time, location, organizer_id, target_audience, is_holiday, color, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      "Whole School Assembly",
      "Everyone attends.",
      "meeting",
      allEventDate,
      allEventDate,
      "09:00",
      "10:00",
      "Auditorium",
      reporterId,
      "all",
      0,
      "#2563EB",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO school_events (
         id, title, description, event_type, start_date, end_date, start_time,
         end_time, location, organizer_id, target_audience, is_holiday, color, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      "Student Coding Club",
      "Students only.",
      "academic",
      studentEventDate,
      studentEventDate,
      "15:00",
      "16:00",
      "Lab 2",
      reporterId,
      "students",
      0,
      "#7C3AED",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO school_events (
         id, title, description, event_type, start_date, end_date, start_time,
         end_time, location, organizer_id, target_audience, is_holiday, color, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      "Other School Event",
      "Not visible across schools.",
      "meeting",
      otherSchoolEventDate,
      otherSchoolEventDate,
      "11:00",
      "12:00",
      "Campus B",
      reporterId,
      "parents",
      0,
      "#DC2626",
      OTHER_SCHOOL,
    );

    db.prepare(
      `INSERT INTO discipline_records (
         id, student_id, incident_type, category, title, description,
         action_taken, reported_by, date, parent_notified, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      childId,
      "moderate",
      "academic",
      "Needs extra math support",
      "Quiz scores have slipped this month.",
      "Teacher follow-up assigned",
      reporterId,
      recentConcernDate,
      1,
      "open",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO discipline_records (
         id, student_id, incident_type, category, title, description,
         action_taken, reported_by, date, parent_notified, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      childId,
      "minor",
      "positive",
      "Great teamwork",
      "Helped classmates during group work.",
      "Praise shared in class",
      reporterId,
      recentPositiveDate,
      1,
      "resolved",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO discipline_records (
         id, student_id, incident_type, category, title, description,
         action_taken, reported_by, date, parent_notified, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      otherStudentId,
      "critical",
      "behavioral",
      "Should not leak",
      "Belongs to another family.",
      "Internal follow-up",
      reporterId,
      unrelatedRecordDate,
      1,
      "open",
      SCHOOL,
    );

    app = buildApp(
      { path: "/api/parent/children", router: parentChildrenRouter },
      { path: "/api/parent/events", router: parentEventsRouter },
      { path: "/api/parent/behavior", router: parentBehaviorRouter },
      { path: "/api/parent/health", router: parentHealthRouter },
      { path: "/api/parent/schedule", router: parentScheduleRouter },
      { path: "/api/parent/transport", router: parentTransportRouter },
      { path: "/api/parent/achievements", router: parentAchievementsRouter },
      { path: "/api/parent/assignments", router: parentAssignmentsRouter },
      { path: "/api/parent/exams", router: parentExamsRouter },
      { path: "/api/parent/fees", router: parentFeesRouter },
      { path: "/api/id-cards", router: idCardsRouter },
      { path: "/api/academic-years", router: academicYearsRouter },
      { path: "/api/student/assignments", router: studentAssignmentsRouter },
      { path: "/api/teacher/assignments", router: teacherAssignmentsRouter },
      { path: "/api/teacher/speed-grader", router: teacherSpeedGraderRouter },
    );
  });

  afterAll(() => {
    cleanParentDashboardTables();
  });

  it("returns only parent-visible events for the current school", async () => {
    const res = await request(app)
      .get("/api/parent/events")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data.map((event: { title: string }) => event.title)).toEqual([
      "Family Math Night",
      "Whole School Assembly",
    ]);
  });

  it("blocks non-parent and unsupported parent event requests", async () => {
    const teacherAsParentRes = await request(app)
      .get("/api/parent/events")
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(teacherAsParentRes.status).toBe(403);

    const invalidQueryRes = await request(app)
      .get("/api/parent/events?month=6")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(invalidQueryRes.status).toBe(400);
  });

  it("returns only linked-child behavior records and summary counts", async () => {
    const res = await request(app)
      .get("/api/parent/behavior")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(res.body.data).toHaveLength(2);
    expect(
      res.body.data.every(
        (record: { student_id: string; student_name: string }) =>
          record.student_id === childId &&
          record.student_name === "Amina ParentChild",
      ),
    ).toBe(true);
    expect(res.body.summary).toEqual(
      expect.objectContaining({
        total: 2,
        recent_concerns: 1,
        positive_items: 1,
        open_items: 1,
      }),
    );
  });

  it("blocks non-parent and unsupported parent behavior requests", async () => {
    const teacherAsParentRes = await request(app)
      .get("/api/parent/behavior")
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(teacherAsParentRes.status).toBe(403);

    const invalidQueryRes = await request(app)
      .get("/api/parent/behavior?student_id=not-allowed")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(invalidQueryRes.status).toBe(400);
  });

  it("returns an empty behavior response for parents without linked children", async () => {
    const res = await request(app)
      .get("/api/parent/behavior")
      .set("Authorization", `Bearer ${parentNoChildrenToken}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(res.body.data).toEqual([]);
    expect(res.body.summary).toEqual({
      total: 0,
      recent_concerns: 0,
      positive_items: 0,
      open_items: 0,
    });
  });

  it("returns linked-child profile, health, schedule, achievement, and assignment data", async () => {
    const [
      childrenRes,
      healthRes,
      scheduleRes,
      transportRes,
      achievementsRes,
      assignmentsRes,
      examsRes,
      examResultsRes,
      feesRes,
      feePaymentsRes,
    ] =
      await Promise.all([
        request(app)
          .get("/api/parent/children")
          .set("Authorization", `Bearer ${parentToken}`),
        request(app)
          .get("/api/parent/health")
          .set("Authorization", `Bearer ${parentToken}`),
        request(app)
          .get("/api/parent/schedule")
          .set("Authorization", `Bearer ${parentToken}`),
        request(app)
          .get("/api/parent/transport")
          .set("Authorization", `Bearer ${parentToken}`),
        request(app)
          .get("/api/parent/achievements")
          .set("Authorization", `Bearer ${parentToken}`),
        request(app)
          .get("/api/parent/assignments")
          .set("Authorization", `Bearer ${parentToken}`),
        request(app)
          .get("/api/parent/exams")
          .set("Authorization", `Bearer ${parentToken}`),
        request(app)
          .get("/api/parent/exams/results")
          .set("Authorization", `Bearer ${parentToken}`),
        request(app)
          .get("/api/parent/fees")
          .set("Authorization", `Bearer ${parentToken}`),
        request(app)
          .get("/api/parent/fees/payments")
          .set("Authorization", `Bearer ${parentToken}`),
      ]);

    expect(childrenRes.status).toBe(200);
    expect(childrenRes.body.data).toHaveLength(1);
    expect(childrenRes.body.data[0]).toEqual(
      expect.objectContaining({
        id: childId,
        class_name: "Class A",
        card_number: "STU-2026-001",
        academic_year: "2025-2026",
      }),
    );

    expect(healthRes.status).toBe(200);
    expect(healthRes.body.data).toHaveLength(1);
    expect(healthRes.body.data[0]).toEqual(
      expect.objectContaining({
        student_id: childId,
        allergies: "Peanuts",
        last_clinic_visit: formatIsoDate(-8),
      }),
    );

    expect(scheduleRes.status).toBe(200);
    expect(scheduleRes.body.data).toHaveLength(1);
    expect(scheduleRes.body.data[0]).toEqual(
      expect.objectContaining({
        student_id: childId,
        course_name: "Algebra",
      }),
    );

    expect(transportRes.status).toBe(200);
    expect(transportRes.body.data).toHaveLength(1);
    expect(transportRes.body.data[0]).toEqual(
      expect.objectContaining({
        student_id: childId,
        transport_id: routeId,
        route_name: "North Route",
        pickup_stop: "Oak Stop",
        pickup_time: "07:15",
        dropoff_stop: "Campus",
        dropoff_time: "15:25",
        current_latitude: 33.5731,
        current_longitude: -7.5898,
        location_source: "gps-provider",
      }),
    );

    expect(achievementsRes.status).toBe(200);
    expect(achievementsRes.body.data.certificates).toHaveLength(1);
    expect(achievementsRes.body.data.badges).toHaveLength(1);
    expect(achievementsRes.body.data.badges[0]).toEqual(
      expect.objectContaining({
        student_id: childId,
        badge_name: "Math Star",
      }),
    );

    expect(assignmentsRes.status).toBe(200);
    expect(assignmentsRes.body.data).toHaveLength(1);
    expect(assignmentsRes.body.data[0]).toEqual(
      expect.objectContaining({
        student_id: childId,
        student_name: "Amina ParentChild",
        title: "Equation Practice",
        status: "active",
        submission_status: "submitted",
        submission_text_content: "Completed first worksheet",
      }),
    );

    expect(examsRes.status).toBe(200);
    expect(examsRes.body.data).toHaveLength(1);
    expect(examsRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          student_id: childId,
          student_name: "Amina ParentChild",
          title: "Algebra Midterm",
          course_id: courseId,
          course_name: "Algebra",
        }),
      ]),
    );
    expect(
      examsRes.body.data.some(
        (exam: { title: string }) => exam.title === "Unlinked History Exam",
      ),
    ).toBe(false);

    expect(examResultsRes.status).toBe(200);
    expect(examResultsRes.body.data).toHaveLength(1);
    expect(examResultsRes.body.data[0]).toEqual(
      expect.objectContaining({
        student_id: childId,
        grade: "A",
        marks_obtained: 91,
      }),
    );

    expect(feesRes.status).toBe(200);
    expect(feesRes.body.data).toHaveLength(2);
    expect(feesRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          invoice_number: "INV-PARENT-001",
          student_id: childId,
          amount: 250,
          status: "pending",
          paid_amount: 0,
          balance_due: 250,
        }),
        expect.objectContaining({
          invoice_number: "INV-PARENT-PAID",
          student_id: childId,
          amount: 175,
          status: "paid",
          paid_amount: 175,
          balance_due: 0,
          payment_count: 1,
          last_payment_amount: 175,
          last_payment_currency: "USD",
          last_payment_method: "card",
          last_payment_status: "completed",
        }),
      ]),
    );
    expect(
      feesRes.body.data.some(
        (fee: { invoice_number: string }) =>
          fee.invoice_number === "INV-PARENT-VOIDED",
      ),
    ).toBe(false);

    expect(feePaymentsRes.status).toBe(200);
    expect(feePaymentsRes.body.data).toHaveLength(1);
    expect(feePaymentsRes.body.data[0]).toEqual(
      expect.objectContaining({
        invoice_number: "INV-PARENT-PAID",
        student_id: childId,
        amount: 175,
        currency: "USD",
        method: "card",
        status: "completed",
      }),
    );
  });

  it("blocks non-parent and unsupported parent schedule requests", async () => {
    const teacherAsParentRes = await request(app)
      .get("/api/parent/schedule")
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(teacherAsParentRes.status).toBe(403);

    const invalidQueryRes = await request(app)
      .get("/api/parent/schedule?day_of_week=monday")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(invalidQueryRes.status).toBe(400);

    const parentWithoutChildrenRes = await request(app)
      .get("/api/parent/schedule")
      .set("Authorization", `Bearer ${parentNoChildrenToken}`);

    expect(parentWithoutChildrenRes.status).toBe(200);
    expect(parentWithoutChildrenRes.body).toEqual({
      status: "success",
      data: [],
    });
  });

  it("blocks non-parent and unsupported parent achievement requests", async () => {
    const teacherAsParentRes = await request(app)
      .get("/api/parent/achievements")
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(teacherAsParentRes.status).toBe(403);

    const invalidQueryRes = await request(app)
      .get("/api/parent/achievements?student_id=not-allowed")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(invalidQueryRes.status).toBe(400);

    const parentWithoutChildrenRes = await request(app)
      .get("/api/parent/achievements")
      .set("Authorization", `Bearer ${parentNoChildrenToken}`);

    expect(parentWithoutChildrenRes.status).toBe(200);
    expect(parentWithoutChildrenRes.body).toEqual({
      status: "success",
      data: {
        certificates: [],
        badges: [],
      },
    });
  });

  it("blocks non-parent and unsupported parent assignment requests", async () => {
    const teacherAsParentRes = await request(app)
      .get("/api/parent/assignments")
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(teacherAsParentRes.status).toBe(403);

    const invalidQueryRes = await request(app)
      .get("/api/parent/assignments?student_id=not-allowed")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(invalidQueryRes.status).toBe(400);

    const parentWithoutChildrenRes = await request(app)
      .get("/api/parent/assignments")
      .set("Authorization", `Bearer ${parentNoChildrenToken}`);

    expect(parentWithoutChildrenRes.status).toBe(200);
    expect(parentWithoutChildrenRes.body).toEqual({
      status: "success",
      data: [],
    });
  });

  it("accepts real student submissions and exposes grading state to parent tasks", async () => {
    const teacherAssignmentsBeforeRes = await request(app)
      .get("/api/teacher/assignments")
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(teacherAssignmentsBeforeRes.status).toBe(200);
    expect(teacherAssignmentsBeforeRes.body.data[0]).toEqual(
      expect.objectContaining({
        id: assignmentId,
        enrolled_student_count: 1,
        submitted_count: 1,
        pending_review_count: 1,
        graded_count: 0,
        missing_submission_count: 0,
      }),
    );

    const submitRes = await request(app)
      .post(`/api/student/assignments/${assignmentId}/submissions`)
      .set("Authorization", `Bearer ${studentToken}`)
      .send({ text_content: "Revised worksheet with all steps shown." });

    expect(submitRes.status).toBe(201);
    expect(submitRes.body.data).toEqual(
      expect.objectContaining({
        assignment_id: assignmentId,
        student_id: childId,
        status: "submitted",
        text_content: "Revised worksheet with all steps shown.",
      }),
    );

    const submissionsRes = await request(app)
      .get(`/api/teacher/speed-grader/submissions/${assignmentId}`)
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(submissionsRes.status).toBe(200);
    expect(submissionsRes.body.data).toHaveLength(1);
    expect(submissionsRes.body.data[0]).toEqual(
      expect.objectContaining({
        id: submitRes.body.data.id,
        student_id: childId,
        student_name: "Amina ParentChild",
        text_content: "Revised worksheet with all steps shown.",
      }),
    );

    const gradeRes = await request(app)
      .patch(`/api/teacher/speed-grader/submissions/${submitRes.body.data.id}/grade`)
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        score: 96,
        feedback: "Clear work and complete corrections.",
        status: "graded",
      });

    expect(gradeRes.status).toBe(200);
    expect(gradeRes.body.data).toEqual(
      expect.objectContaining({
        id: submitRes.body.data.id,
        status: "graded",
        score: 96,
        feedback: "Clear work and complete corrections.",
      }),
    );

    const teacherAssignmentsAfterRes = await request(app)
      .get("/api/teacher/assignments")
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(teacherAssignmentsAfterRes.status).toBe(200);
    expect(teacherAssignmentsAfterRes.body.data[0]).toEqual(
      expect.objectContaining({
        id: assignmentId,
        enrolled_student_count: 1,
        submitted_count: 1,
        pending_review_count: 0,
        graded_count: 1,
        missing_submission_count: 0,
        latest_submission_at: submitRes.body.data.submitted_at,
      }),
    );

    const parentAssignmentsRes = await request(app)
      .get("/api/parent/assignments")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(parentAssignmentsRes.status).toBe(200);
    expect(parentAssignmentsRes.body.data[0]).toEqual(
      expect.objectContaining({
        id: assignmentId,
        submission_id: submitRes.body.data.id,
        submission_status: "graded",
        submitted_at: submitRes.body.data.submitted_at,
        submission_score: 96,
        submission_feedback: "Clear work and complete corrections.",
      }),
    );

    const closeAssignmentRes = await request(app)
      .put(`/api/teacher/assignments/${assignmentId}/close`)
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(closeAssignmentRes.status).toBe(200);
    expect(closeAssignmentRes.body.data).toEqual(
      expect.objectContaining({
        id: assignmentId,
        status: "closed",
        enrolled_student_count: 1,
        submitted_count: 1,
        pending_review_count: 0,
        graded_count: 1,
      }),
    );
  });

  it("refreshes student snapshot source data through real admin ID-card and academic-year APIs", async () => {
    const cardUpdateRes = await request(app)
      .put(`/api/id-cards/${cardId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        class_name: "Class B",
        photo_url: "/uploads/avatars/amina-updated.png",
      });

    expect(cardUpdateRes.status).toBe(200);
    expect(cardUpdateRes.body.status).toBe("success");
    expect(cardUpdateRes.body.data).toEqual(
      expect.objectContaining({
        id: cardId,
        student_id: childId,
        class_name: "Class B",
        photo_url: "/uploads/avatars/amina-updated.png",
      }),
    );

    const nextYearRes = await request(app)
      .post("/api/academic-years")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "2026-2027",
        start_date: formatIsoDate(120),
        end_date: formatIsoDate(480),
        is_current: true,
        status: "active",
      });

    expect(nextYearRes.status).toBe(201);
    expect(nextYearRes.body.data).toEqual(
      expect.objectContaining({
        name: "2026-2027",
        is_current: 1,
        status: "active",
      }),
    );

    const batchRes = await request(app)
      .post("/api/id-cards/batch")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    expect(batchRes.status).toBe(201);
    expect(batchRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          student_id: otherStudentId,
          status: "active",
        }),
      ]),
    );
    expect(
      batchRes.body.data.some(
        (card: { student_id: string }) => card.student_id === childId,
      ),
    ).toBe(false);

    const childrenRes = await request(app)
      .get("/api/parent/children")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(childrenRes.status).toBe(200);
    expect(childrenRes.body.data[0]).toEqual(
      expect.objectContaining({
        id: childId,
        class_name: "Class B",
        photo_url: "/uploads/avatars/amina-updated.png",
        academic_year: "2026-2027",
      }),
    );
  });
});
