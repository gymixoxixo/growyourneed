import fs from "fs";
import path from "path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import parentConferencesRouter from "../backend/routes/parent/conferences";
import {
  parentConferenceBookingStatuses,
  parentConferenceNotesMaxLength,
  parentConferenceSlotStatuses,
  type ParentConferenceBooking,
  type ParentConferenceBookingEmptyResponse,
  type ParentConferenceBookingResponse,
  type ParentConferenceBookingsResponse,
  type ParentConferenceOverviewResponse,
  type ParentConferenceSlot,
  type ParentConferenceSlotsResponse,
} from "../shared/parent-conferences";
import {
  PARENT_CONFERENCE_BOOKINGS_QUERY_KEY,
  PARENT_CONFERENCE_OVERVIEW_QUERY_KEY,
  PARENT_CONFERENCE_SLOTS_QUERY_KEY,
} from "../src/hooks/parent/useParentConferences";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-parent-conferences-${RUN_ID}`;
const OTHER_SCHOOL = `test-parent-conferences-other-${RUN_ID}`;
const slotId = "11111111-1111-4111-8111-111111111111";
const bookingId = "22222222-2222-4222-8222-222222222222";

let app: ReturnType<typeof buildApp>;

interface StudentSeed {
  id?: string;
  schoolId: string;
  parentEmail: string;
  name: string;
}

function seedStudent({ id = uuidv4(), schoolId, parentEmail, name }: StudentSeed) {
  db.prepare(
    `INSERT INTO students (
       id,
       name,
       email,
       grade,
       status,
       parent_name,
       parent_email,
       school_id
     ) VALUES (?, ?, ?, 'Grade 6', 'active', 'Conference Parent', ?, ?)`,
  ).run(id, name, `${id}@student.test`, parentEmail, schoolId);

  return id;
}

function linkGuardian({
  parentId,
  parentEmail,
  studentId,
  schoolId,
}: {
  parentId: string;
  parentEmail: string;
  studentId: string;
  schoolId: string;
}) {
  db.prepare(
    `INSERT INTO guardian_student_relationships (
       id,
       school_id,
       student_id,
       guardian_user_id,
       guardian_email,
       guardian_name,
       relationship,
       status
     ) VALUES (?, ?, ?, ?, ?, 'Conference Parent', 'parent', 'active')`,
  ).run(uuidv4(), schoolId, studentId, parentId, parentEmail);
}

function seedSlot({
  teacherId,
  schoolId,
  status = "available",
  slotDate = "2026-06-20",
}: {
  teacherId: string;
  schoolId: string;
  status?: ParentConferenceSlot["status"];
  slotDate?: string;
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO conference_slots (
       id,
       teacher_id,
       slot_date,
       start_time,
       end_time,
       duration_minutes,
       status,
       school_id
     ) VALUES (?, ?, ?, '09:00', '09:20', 20, ?, ?)`,
  ).run(id, teacherId, slotDate, status, schoolId);

  return id;
}

function seedBooking({
  parentId,
  studentId,
  slotId: seededSlotId,
  schoolId,
  status = "booked",
}: {
  parentId: string;
  studentId: string | null;
  slotId: string;
  schoolId: string;
  status?: ParentConferenceBooking["status"];
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO conference_bookings (
       id,
       slot_id,
       parent_id,
       student_id,
       notes,
       status,
       school_id
     ) VALUES (?, ?, ?, ?, 'Seeded conference note', ?, ?)`,
  ).run(id, seededSlotId, parentId, studentId, status, schoolId);

  return id;
}

function buildSlot(): ParentConferenceSlot {
  return {
    id: slotId,
    teacher_id: "teacher-1",
    teacher_name: "Conference Teacher",
    slot_date: "2026-06-20",
    start_time: "09:00",
    end_time: "09:20",
    duration_minutes: 20,
    status: "available",
    school_id: SCHOOL,
    created_at: "2026-06-07T10:00:00.000Z",
    updated_at: "2026-06-07T10:00:00.000Z",
  };
}

function buildBooking(): ParentConferenceBooking {
  return {
    id: bookingId,
    slot_id: slotId,
    slot_date: "2026-06-20",
    start_time: "09:00",
    end_time: "09:20",
    teacher_name: "Conference Teacher",
    parent_id: "parent-1",
    student_id: "student-1",
    student_name: "Conference Student",
    notes: "Discuss progress",
    status: "booked",
    school_id: SCHOOL,
    created_at: "2026-06-07T10:00:00.000Z",
    updated_at: "2026-06-07T10:00:00.000Z",
  };
}

function cleanConferenceTables() {
  db.prepare(
    "DELETE FROM conference_bookings WHERE school_id IN (?, ?)",
  ).run(SCHOOL, OTHER_SCHOOL);
  db.prepare("DELETE FROM conference_slots WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
  db.prepare(
    "DELETE FROM guardian_student_relationships WHERE school_id IN (?, ?)",
  ).run(SCHOOL, OTHER_SCHOOL);
  db.prepare("DELETE FROM students WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
  db.prepare("DELETE FROM users WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
}

describe("parent conference wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/parent/conferences",
      router: parentConferencesRouter,
    });
  });

  afterEach(() => {
    cleanConferenceTables();
  });

  it("keeps parent conference contracts typed and shared", () => {
    expect(PARENT_CONFERENCE_OVERVIEW_QUERY_KEY).toEqual([
      "parent-conferences",
      "overview",
    ]);
    expect(PARENT_CONFERENCE_SLOTS_QUERY_KEY).toEqual([
      "parent-conferences",
      "slots",
    ]);
    expect(PARENT_CONFERENCE_BOOKINGS_QUERY_KEY).toEqual([
      "parent-conferences",
      "bookings",
    ]);
    expect(Array.from(parentConferenceSlotStatuses)).toEqual([
      "available",
      "booked",
      "cancelled",
    ]);
    expect(Array.from(parentConferenceBookingStatuses)).toEqual([
      "booked",
      "cancelled",
      "completed",
    ]);
    expect(parentConferenceNotesMaxLength).toBe(500);

    const slot = buildSlot();
    const booking = buildBooking();
    const overviewResponse = {
      status: "success",
      data: {
        availableSlots: [slot],
        myBookings: [booking],
      },
    } satisfies ParentConferenceOverviewResponse;
    const slotsResponse = {
      status: "success",
      data: [slot],
    } satisfies ParentConferenceSlotsResponse;
    const bookingsResponse = {
      status: "success",
      data: [booking],
    } satisfies ParentConferenceBookingsResponse;
    const bookingResponse = {
      status: "success",
      data: booking,
    } satisfies ParentConferenceBookingResponse;
    const emptyResponse = {
      status: "success",
      data: null,
    } satisfies ParentConferenceBookingEmptyResponse;

    expect(overviewResponse.data.availableSlots[0].status).toBe("available");
    expect(slotsResponse.data[0].duration_minutes).toBe(20);
    expect(bookingsResponse.data[0].status).toBe("booked");
    expect(bookingResponse.data.student_name).toBe("Conference Student");
    expect(emptyResponse.data).toBeNull();
  });

  it("lists, books, and cancels parent conference slots within school and ownership scope", async () => {
    cleanConferenceTables();
    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `conference-parent-${RUN_ID}@test.edu`,
      name: "Conference Parent",
    });
    const otherParent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `conference-other-parent-${RUN_ID}@test.edu`,
      name: "Other Conference Parent",
    });
    const crossSchoolParent = createTestUser({
      role: "parent",
      school_id: OTHER_SCHOOL,
      email: `conference-cross-parent-${RUN_ID}@test.edu`,
      name: "Cross Conference Parent",
    });
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `conference-teacher-${RUN_ID}@test.edu`,
      name: "Conference Teacher",
    });
    const otherSchoolTeacher = createTestUser({
      role: "teacher",
      school_id: OTHER_SCHOOL,
      email: `conference-other-teacher-${RUN_ID}@test.edu`,
      name: "Other Conference Teacher",
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `conference-admin-${RUN_ID}@test.edu`,
      name: "Conference Admin",
    });

    const studentId = seedStudent({
      schoolId: SCHOOL,
      parentEmail: parent.email,
      name: "Conference Student",
    });
    const otherStudentId = seedStudent({
      schoolId: SCHOOL,
      parentEmail: otherParent.email,
      name: "Other Conference Student",
    });
    const crossStudentId = seedStudent({
      schoolId: OTHER_SCHOOL,
      parentEmail: crossSchoolParent.email,
      name: "Cross Conference Student",
    });
    linkGuardian({
      parentId: parent.id,
      parentEmail: parent.email,
      studentId,
      schoolId: SCHOOL,
    });
    linkGuardian({
      parentId: otherParent.id,
      parentEmail: otherParent.email,
      studentId: otherStudentId,
      schoolId: SCHOOL,
    });
    linkGuardian({
      parentId: crossSchoolParent.id,
      parentEmail: crossSchoolParent.email,
      studentId: crossStudentId,
      schoolId: OTHER_SCHOOL,
    });

    const availableSlotId = seedSlot({
      teacherId: teacher.id,
      schoolId: SCHOOL,
    });
    const otherSchoolSlotId = seedSlot({
      teacherId: otherSchoolTeacher.id,
      schoolId: OTHER_SCHOOL,
    });
    const bookedSlotId = seedSlot({
      teacherId: teacher.id,
      schoolId: SCHOOL,
      status: "booked",
      slotDate: "2026-06-21",
    });
    seedBooking({
      parentId: otherParent.id,
      studentId: otherStudentId,
      slotId: bookedSlotId,
      schoolId: SCHOOL,
    });

    const slotsRes = await request(app)
      .get("/api/parent/conferences/slots")
      .set("Authorization", `Bearer ${parent.token}`);

    expect(slotsRes.status).toBe(200);
    const listedSlotIds = (slotsRes.body.data as ParentConferenceSlot[]).map(
      (slot) => slot.id,
    );
    expect(listedSlotIds).toEqual([availableSlotId]);
    expect(listedSlotIds).not.toContain(otherSchoolSlotId);
    expect(listedSlotIds).not.toContain(bookedSlotId);

    const adminListRes = await request(app)
      .get("/api/parent/conferences/slots")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminListRes.status).toBe(403);

    const invalidStudentRes = await request(app)
      .post("/api/parent/conferences/bookings")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        slot_id: availableSlotId,
        student_id: otherStudentId,
      });
    expect(invalidStudentRes.status).toBe(403);

    const invalidNotesRes = await request(app)
      .post("/api/parent/conferences/bookings")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        slot_id: availableSlotId,
        notes: "x".repeat(parentConferenceNotesMaxLength + 1),
      });
    expect(invalidNotesRes.status).toBe(400);

    const createRes = await request(app)
      .post("/api/parent/conferences/bookings")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        slot_id: availableSlotId,
        student_id: studentId,
        notes: "  Discuss math progress  ",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.status).toBe("success");
    const created = createRes.body.data as ParentConferenceBooking;
    expect(created).toEqual(
      expect.objectContaining({
        slot_id: availableSlotId,
        parent_id: parent.id,
        student_id: studentId,
        student_name: "Conference Student",
        teacher_name: "Conference Teacher",
        notes: "Discuss math progress",
        status: "booked",
        school_id: SCHOOL,
      }),
    );

    const storedSlot = db
      .prepare(
        `SELECT status
         FROM conference_slots
         WHERE id = ? AND school_id = ?`,
      )
      .get(availableSlotId, SCHOOL) as { status: string } | undefined;
    expect(storedSlot?.status).toBe("booked");

    const overviewRes = await request(app)
      .get("/api/parent/conferences")
      .set("Authorization", `Bearer ${parent.token}`);
    expect(overviewRes.status).toBe(200);
    expect(
      (
        overviewRes.body.data.myBookings as ParentConferenceBooking[]
      ).map((booking) => booking.id),
    ).toEqual([created.id]);

    const otherDeleteRes = await request(app)
      .delete(`/api/parent/conferences/bookings/${created.id}`)
      .set("Authorization", `Bearer ${otherParent.token}`);
    expect(otherDeleteRes.status).toBe(404);

    const crossDeleteRes = await request(app)
      .delete(`/api/parent/conferences/bookings/${created.id}`)
      .set("Authorization", `Bearer ${crossSchoolParent.token}`);
    expect(crossDeleteRes.status).toBe(404);

    const deleteRes = await request(app)
      .delete(`/api/parent/conferences/bookings/${created.id}`)
      .set("Authorization", `Bearer ${parent.token}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({ status: "success", data: null });

    const cancelled = db
      .prepare(
        `SELECT status
         FROM conference_bookings
         WHERE id = ? AND school_id = ?`,
      )
      .get(created.id, SCHOOL) as { status: string } | undefined;
    const releasedSlot = db
      .prepare(
        `SELECT status
         FROM conference_slots
         WHERE id = ? AND school_id = ?`,
      )
      .get(availableSlotId, SCHOOL) as { status: string } | undefined;

    expect(cancelled?.status).toBe("cancelled");
    expect(releasedSlot?.status).toBe("available");
  });

  it("rejects missing slots and non-booked cancellation", async () => {
    cleanConferenceTables();
    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `conference-validation-parent-${RUN_ID}@test.edu`,
      name: "Conference Validation Parent",
    });
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `conference-validation-teacher-${RUN_ID}@test.edu`,
      name: "Conference Validation Teacher",
    });
    const studentId = seedStudent({
      schoolId: SCHOOL,
      parentEmail: parent.email,
      name: "Validation Conference Student",
    });
    linkGuardian({
      parentId: parent.id,
      parentEmail: parent.email,
      studentId,
      schoolId: SCHOOL,
    });

    const missingSlotRes = await request(app)
      .post("/api/parent/conferences/bookings")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        slot_id: uuidv4(),
      });
    expect(missingSlotRes.status).toBe(404);

    const slotIdForCancelledBooking = seedSlot({
      teacherId: teacher.id,
      schoolId: SCHOOL,
      status: "available",
      slotDate: "2026-06-22",
    });
    const cancelledBookingId = seedBooking({
      parentId: parent.id,
      studentId,
      slotId: slotIdForCancelledBooking,
      schoolId: SCHOOL,
      status: "cancelled",
    });

    const cancelRes = await request(app)
      .delete(`/api/parent/conferences/bookings/${cancelledBookingId}`)
      .set("Authorization", `Bearer ${parent.token}`);
    expect(cancelRes.status).toBe(400);
  });

  it("keeps parent conference frontend on typed hooks and modal cancellation", () => {
    const page = fs.readFileSync(
      path.join(process.cwd(), "src/pages/parent/Conferences/index.tsx"),
      "utf8",
    );
    const hook = fs.readFileSync(
      path.join(process.cwd(), "src/hooks/parent/useParentConferences.ts"),
      "utf8",
    );
    const barrel = fs.readFileSync(
      path.join(process.cwd(), "src/hooks/parent/index.ts"),
      "utf8",
    );
    const route = fs.readFileSync(
      path.join(process.cwd(), "backend/routes/parent/conferences.ts"),
      "utf8",
    );
    const nativeConfirmCall = ["window", "confirm"].join(".");
    const nativePromptCall = ["window", "prompt"].join(".");

    expect(page).toContain("ConfirmModal");
    expect(page).toContain("ParentDataErrorState");
    expect(page).toContain("parentConferenceNotesMaxLength");
    expect(page).toContain("useBookConference");
    expect(page).toContain("useCancelConference");
    expect(page).toContain("slotsQuery.isError");
    expect(page).toContain("bookingsQuery.isError");
    expect(page).not.toContain(nativeConfirmCall);
    expect(page).not.toContain(nativePromptCall);
    expect(hook).toContain("ParentConferenceBookingResponse");
    expect(hook).toContain("PARENT_CONFERENCE_BOOKINGS_QUERY_KEY");
    expect(hook).toContain("useParentConferenceOverview");
    expect(hook).toContain("/parent/conferences/bookings");
    expect(barrel).toContain('export * from "./useParentConferences"');
    expect(route).toContain("Parent access required");
    expect(route).toContain("parentCanAccessStudent");
    expect(route).toContain("db.transaction");
    expect(route).toContain("ParentConferenceBookingResponse");
  });
});
