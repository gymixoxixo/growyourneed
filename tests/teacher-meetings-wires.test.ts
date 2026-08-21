import fs from "node:fs";
import path from "node:path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  TEACHER_MEETINGS_QUERY_KEY,
  TEACHER_OFFICE_HOURS_QUERY_KEY,
} from "../apps/web/src/hooks/teacher/useTeacherMeetings";
import teacherMeetingsRouter from "../backend/routes/teacher/meetings";
import {
  teacherMeetingCreateSchema,
  teacherMeetingListQuerySchema,
  teacherMeetingUpdateSchema,
  teacherOfficeHoursSaveSchema,
} from "../backend/validations";
import {
  type TeacherMeeting,
  type TeacherMeetingResponse,
  type TeacherOfficeHoursResponse,
  teacherMeetingStatuses,
  teacherMeetingTypes,
  teacherOfficeHourDays,
} from "../shared/teacher-meetings";
import { buildApp, cleanTable, cleanupUser, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-teacher-meetings-${RUN_ID}`;
const OTHER_SCHOOL = `test-teacher-meetings-other-${RUN_ID}`;
const createdUserIds = new Set<string>();

let app: ReturnType<typeof buildApp>;

const familyConferencePayload = {
  title: "Family conference",
  with_name: "Parent Team",
  meeting_type: "in-person",
  meeting_date: "2026-09-01",
  start_time: "09:00",
  location: "Room 204",
  notes: "Bring progress data",
};

const invalidOfficeHourSlots = [
  {
    day_of_week: "Monday",
    start_time: "11:00",
    end_time: "10:00",
    enabled: true,
  },
];

const validOfficeHourSlots = [
  {
    day_of_week: "Monday",
    start_time: "08:00",
    end_time: "09:30",
    location: "Room 12",
    enabled: true,
  },
  {
    day_of_week: "Tuesday",
    start_time: "",
    end_time: "",
    enabled: false,
  },
];

type TestUser = ReturnType<typeof createTestUser>;

interface MeetingAccessUsers {
  teacher: TestUser;
  sameSchoolTeacher: TestUser;
  otherSchoolTeacher: TestUser;
  admin: TestUser;
  teacherWithoutSchool: TestUser;
}

function cleanMeetingsTables() {
  for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
    cleanTable("office_hours", schoolId);
    cleanTable("meetings", schoolId);
  }
  for (const userId of createdUserIds) {
    cleanupUser(userId);
  }
  createdUserIds.clear();
}

function trackUser(user: ReturnType<typeof createTestUser>) {
  createdUserIds.add(user.id);
  return user;
}

function createTeacher(schoolId = SCHOOL) {
  return trackUser(
    createTestUser({
      role: "teacher",
      school_id: schoolId,
      email: `teacher-meetings-${uuidv4()}@test.edu`,
      name: "Meetings Teacher",
    }),
  );
}

function bearerToken(token: string) {
  return `Bearer ${token}`;
}

function readProjectFile(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

function createMeetingAccessUsers(): MeetingAccessUsers {
  const teacher = createTeacher();
  const sameSchoolTeacher = createTeacher();
  const otherSchoolTeacher = createTeacher(OTHER_SCHOOL);
  const admin = trackUser(
    createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `teacher-meetings-admin-${RUN_ID}@test.edu`,
      name: "Meetings Admin",
    }),
  );
  const teacherWithoutSchool = trackUser(
    createTestUser({
      role: "teacher",
      school_id: null,
      email: `teacher-meetings-noschool-${RUN_ID}@test.edu`,
      name: "Missing School Teacher",
    }),
  );

  return { teacher, sameSchoolTeacher, otherSchoolTeacher, admin, teacherWithoutSchool };
}

function expectMeetingContractConstants() {
  expect(teacherMeetingTypes).toEqual(["video", "in-person", "phone"]);
  expect(teacherMeetingStatuses).toEqual(["scheduled", "completed", "cancelled"]);
  expect(teacherOfficeHourDays).toContain("Monday");
  expect(TEACHER_MEETINGS_QUERY_KEY).toEqual(["teacher-meetings"]);
  expect(TEACHER_OFFICE_HOURS_QUERY_KEY).toEqual(["teacher-office-hours"]);
}

function expectMeetingListValidationSchemas() {
  expect(
    teacherMeetingListQuerySchema.safeParse({
      query: { status: "scheduled", upcoming: "true" },
      body: {},
    }).success,
  ).toBe(true);
  expect(
    teacherMeetingListQuerySchema.safeParse({
      query: { status: "archived" },
      body: {},
    }).success,
  ).toBe(false);
}

function expectMeetingMutationValidationSchemas() {
  expect(
    teacherMeetingCreateSchema.safeParse({
      query: {},
      body: {
        title: "Family meeting",
        meeting_type: "in-person",
        meeting_date: "2026-09-01",
        start_time: "09:30",
        duration_minutes: 30,
        location: "Room 204",
      },
    }).success,
  ).toBe(true);
  expect(
    teacherMeetingCreateSchema.safeParse({
      query: {},
      body: { title: "", meeting_type: "video" },
    }).success,
  ).toBe(false);
  expect(
    teacherMeetingUpdateSchema.safeParse({
      params: { id: uuidv4() },
      query: {},
      body: {},
    }).success,
  ).toBe(false);
}

function expectOfficeHoursValidationSchemas() {
  expect(
    teacherOfficeHoursSaveSchema.safeParse({
      query: {},
      body: {
        slots: [
          {
            day_of_week: "Monday",
            start_time: "08:00",
            end_time: "09:00",
            location: "Room 1",
            enabled: true,
          },
          { day_of_week: "Monday", start_time: "", end_time: "", enabled: false },
        ],
      },
    }).success,
  ).toBe(false);
  expect(
    teacherOfficeHoursSaveSchema.safeParse({
      query: {},
      body: {
        slots: [{ day_of_week: "Tuesday", start_time: "10:00", end_time: "09:00", enabled: true }],
      },
    }).success,
  ).toBe(false);
}

function expectSharedMeetingContracts() {
  expectMeetingContractConstants();
  expectMeetingListValidationSchemas();
  expectMeetingMutationValidationSchemas();
  expectOfficeHoursValidationSchemas();
}

async function expectForbiddenMeetingAccess(users: MeetingAccessUsers) {
  const forbiddenRes = await request(app)
    .post("/api/teacher/meetings")
    .set("Authorization", bearerToken(users.admin.token))
    .send({ title: "Admin meeting" });
  expect(forbiddenRes.status).toBe(403);

  const missingSchoolRes = await request(app)
    .get("/api/teacher/meetings")
    .set("Authorization", bearerToken(users.teacherWithoutSchool.token));
  expect(missingSchoolRes.status).toBe(403);
}

async function createFamilyConference(token: string) {
  const createRes = await request(app)
    .post("/api/teacher/meetings")
    .set("Authorization", bearerToken(token))
    .send(familyConferencePayload);
  expect(createRes.status).toBe(201);

  return (createRes.body as TeacherMeetingResponse).data;
}

async function expectTeacherListContainsOnlyMeeting(token: string, meetingId: string) {
  const listRes = await request(app)
    .get("/api/teacher/meetings?status=scheduled&upcoming=true")
    .set("Authorization", bearerToken(token));
  expect(listRes.status).toBe(200);
  expect((listRes.body.data as TeacherMeeting[]).map((item) => item.id)).toEqual([meetingId]);
}

async function expectMeetingScopeGuards(users: MeetingAccessUsers, meetingId: string) {
  const invalidQueryRes = await request(app)
    .get("/api/teacher/meetings?teacher_id=someone-else")
    .set("Authorization", bearerToken(users.teacher.token));
  expect(invalidQueryRes.status).toBe(400);

  const crossTeacherRes = await request(app)
    .put(`/api/teacher/meetings/${meetingId}`)
    .set("Authorization", bearerToken(users.sameSchoolTeacher.token))
    .send({ status: "completed" });
  expect(crossTeacherRes.status).toBe(404);

  const crossSchoolRes = await request(app)
    .get(`/api/teacher/meetings/${meetingId}`)
    .set("Authorization", bearerToken(users.otherSchoolTeacher.token));
  expect(crossSchoolRes.status).toBe(404);
}

async function expectTeacherCanCompleteMeetingWithoutLocation(token: string, meetingId: string) {
  const emptyUpdateRes = await request(app)
    .put(`/api/teacher/meetings/${meetingId}`)
    .set("Authorization", bearerToken(token))
    .send({});
  expect(emptyUpdateRes.status).toBe(400);

  const clearLocationRes = await request(app)
    .put(`/api/teacher/meetings/${meetingId}`)
    .set("Authorization", bearerToken(token))
    .send({ location: "", status: "completed" });
  expect(clearLocationRes.status).toBe(200);
  expect((clearLocationRes.body as TeacherMeetingResponse).data.location).toBeNull();
  expect((clearLocationRes.body as TeacherMeetingResponse).data.status).toBe("completed");
}

async function expectTeacherMeetingRowIsolation() {
  const users = createMeetingAccessUsers();

  await expectForbiddenMeetingAccess(users);
  const created = await createFamilyConference(users.teacher.token);
  expect(created.location).toBe("Room 204");
  expect(created.teacher_id).toBe(users.teacher.id);

  await expectTeacherListContainsOnlyMeeting(users.teacher.token, created.id);
  await expectMeetingScopeGuards(users, created.id);
  await expectTeacherCanCompleteMeetingWithoutLocation(users.teacher.token, created.id);
}

async function expectInvalidOfficeHoursRejected(token: string) {
  const invalidTimeRes = await request(app)
    .put("/api/teacher/meetings/office-hours")
    .set("Authorization", bearerToken(token))
    .send({ slots: invalidOfficeHourSlots });

  expect(invalidTimeRes.status).toBe(400);
}

async function expectOfficeHoursSaveRoundTrip(token: string) {
  const saveRes = await request(app)
    .put("/api/teacher/meetings/office-hours")
    .set("Authorization", bearerToken(token))
    .send({ slots: validOfficeHourSlots });
  expect(saveRes.status).toBe(200);

  const saved = (saveRes.body as TeacherOfficeHoursResponse).data;
  expect(saved).toHaveLength(2);
  expect(saved[0]).toEqual(
    expect.objectContaining({
      day_of_week: "Monday",
      location: "Room 12",
      enabled: true,
    }),
  );
  expect(saved[1].enabled).toBe(false);
}

async function expectOfficeHoursBehavior() {
  const teacher = createTeacher();

  await expectInvalidOfficeHoursRejected(teacher.token);
  await expectOfficeHoursSaveRoundTrip(teacher.token);
}

function expectSchedulePageWiring() {
  const page = readProjectFile("apps/web/src/pages/teacher/Meetings/ScheduleMeeting/index.tsx");
  const hook = readProjectFile("apps/web/src/hooks/teacher/useTeacherMeetings.ts");
  const route = readProjectFile("backend/routes/teacher/meetings.ts");

  expect(page).toContain("location:");
  expect(page).toContain('form.type === "in-person"');
  expect(page).toContain("isAxiosError");
  expect(page).not.toContain(["window", "confirm"].join("."));
  expect(hook).toContain("TeacherMeetingListResponse");
  expect(hook).toContain("TEACHER_MEETINGS_QUERY_KEY");
  expect(route).toContain('restrictTo("teacher")');
  expect(route).toContain("teacherMeetingCreateSchema");
  expect(route).toContain("teacherOfficeHoursSaveSchema");
  expect(route).not.toContain("COALESCE");
}

describe("teacher meetings wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/teacher/meetings",
      router: teacherMeetingsRouter,
    });
  });

  afterEach(() => {
    cleanMeetingsTables();
  });

  it("keeps shared meeting contracts aligned with validation and hook keys", () => {
    expectSharedMeetingContracts();
  });

  it("restricts meetings to teachers with school context and their own rows", async () => {
    await expectTeacherMeetingRowIsolation();
  });

  it("validates office hours and returns boolean-enabled slots", async () => {
    await expectOfficeHoursBehavior();
  });

  it("keeps schedule page and hooks wired to the real meetings contract", () => {
    expectSchedulePageWiring();
  });
});
