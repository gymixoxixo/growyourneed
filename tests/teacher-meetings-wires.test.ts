import fs from "fs";
import path from "path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import teacherMeetingsRouter from "../backend/routes/teacher/meetings";
import {
  teacherMeetingCreateSchema,
  teacherMeetingListQuerySchema,
  teacherMeetingUpdateSchema,
  teacherOfficeHoursSaveSchema,
} from "../backend/validations";
import {
  teacherMeetingStatuses,
  teacherMeetingTypes,
  teacherOfficeHourDays,
  type TeacherMeeting,
  type TeacherMeetingResponse,
  type TeacherOfficeHoursResponse,
} from "../shared/teacher-meetings";
import {
  TEACHER_MEETINGS_QUERY_KEY,
  TEACHER_OFFICE_HOURS_QUERY_KEY,
} from "../src/hooks/teacher/useTeacherMeetings";
import { buildApp, cleanTable, cleanupUser, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-teacher-meetings-${RUN_ID}`;
const OTHER_SCHOOL = `test-teacher-meetings-other-${RUN_ID}`;
const createdUserIds = new Set<string>();

let app: ReturnType<typeof buildApp>;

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
    expect(teacherMeetingTypes).toEqual(["video", "in-person", "phone"]);
    expect(teacherMeetingStatuses).toEqual([
      "scheduled",
      "completed",
      "cancelled",
    ]);
    expect(teacherOfficeHourDays).toContain("Monday");
    expect(TEACHER_MEETINGS_QUERY_KEY).toEqual(["teacher-meetings"]);
    expect(TEACHER_OFFICE_HOURS_QUERY_KEY).toEqual(["teacher-office-hours"]);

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
        body: {
          title: "",
          meeting_type: "video",
        },
      }).success,
    ).toBe(false);
    expect(
      teacherMeetingUpdateSchema.safeParse({
        params: { id: uuidv4() },
        query: {},
        body: {},
      }).success,
    ).toBe(false);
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
            {
              day_of_week: "Monday",
              start_time: "",
              end_time: "",
              enabled: false,
            },
          ],
        },
      }).success,
    ).toBe(false);
    expect(
      teacherOfficeHoursSaveSchema.safeParse({
        query: {},
        body: {
          slots: [
            {
              day_of_week: "Tuesday",
              start_time: "10:00",
              end_time: "09:00",
              enabled: true,
            },
          ],
        },
      }).success,
    ).toBe(false);
  });

  it("restricts meetings to teachers with school context and their own rows", async () => {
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

    const forbiddenRes = await request(app)
      .post("/api/teacher/meetings")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ title: "Admin meeting" });
    expect(forbiddenRes.status).toBe(403);

    const missingSchoolRes = await request(app)
      .get("/api/teacher/meetings")
      .set("Authorization", `Bearer ${teacherWithoutSchool.token}`);
    expect(missingSchoolRes.status).toBe(403);

    const createRes = await request(app)
      .post("/api/teacher/meetings")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        title: "Family conference",
        with_name: "Parent Team",
        meeting_type: "in-person",
        meeting_date: "2026-09-01",
        start_time: "09:00",
        location: "Room 204",
        notes: "Bring progress data",
      });
    expect(createRes.status).toBe(201);
    const created = (createRes.body as TeacherMeetingResponse).data;
    expect(created.location).toBe("Room 204");
    expect(created.teacher_id).toBe(teacher.id);

    const listRes = await request(app)
      .get("/api/teacher/meetings?status=scheduled&upcoming=true")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(listRes.status).toBe(200);
    expect(
      (listRes.body.data as TeacherMeeting[]).map((item) => item.id),
    ).toEqual([created.id]);

    const invalidQueryRes = await request(app)
      .get("/api/teacher/meetings?teacher_id=someone-else")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(invalidQueryRes.status).toBe(400);

    const crossTeacherRes = await request(app)
      .put(`/api/teacher/meetings/${created.id}`)
      .set("Authorization", `Bearer ${sameSchoolTeacher.token}`)
      .send({ status: "completed" });
    expect(crossTeacherRes.status).toBe(404);

    const crossSchoolRes = await request(app)
      .get(`/api/teacher/meetings/${created.id}`)
      .set("Authorization", `Bearer ${otherSchoolTeacher.token}`);
    expect(crossSchoolRes.status).toBe(404);

    const emptyUpdateRes = await request(app)
      .put(`/api/teacher/meetings/${created.id}`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({});
    expect(emptyUpdateRes.status).toBe(400);

    const clearLocationRes = await request(app)
      .put(`/api/teacher/meetings/${created.id}`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({ location: "", status: "completed" });
    expect(clearLocationRes.status).toBe(200);
    expect(
      (clearLocationRes.body as TeacherMeetingResponse).data.location,
    ).toBeNull();
    expect((clearLocationRes.body as TeacherMeetingResponse).data.status).toBe(
      "completed",
    );
  });

  it("validates office hours and returns boolean-enabled slots", async () => {
    const teacher = createTeacher();

    const invalidTimeRes = await request(app)
      .put("/api/teacher/meetings/office-hours")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        slots: [
          {
            day_of_week: "Monday",
            start_time: "11:00",
            end_time: "10:00",
            enabled: true,
          },
        ],
      });
    expect(invalidTimeRes.status).toBe(400);

    const saveRes = await request(app)
      .put("/api/teacher/meetings/office-hours")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        slots: [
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
        ],
      });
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
  });

  it("keeps schedule page and hooks wired to the real meetings contract", () => {
    const page = fs.readFileSync(
      path.join(
        process.cwd(),
        "src/pages/teacher/Meetings/ScheduleMeeting/index.tsx",
      ),
      "utf8",
    );
    const hook = fs.readFileSync(
      path.join(process.cwd(), "src/hooks/teacher/useTeacherMeetings.ts"),
      "utf8",
    );
    const route = fs.readFileSync(
      path.join(process.cwd(), "backend/routes/teacher/meetings.ts"),
      "utf8",
    );

    expect(page).toContain("location:");
    expect(page).toContain("form.type === \"in-person\"");
    expect(page).toContain("isAxiosError");
    expect(page).not.toContain(["window", "confirm"].join("."));
    expect(hook).toContain("TeacherMeetingListResponse");
    expect(hook).toContain("TEACHER_MEETINGS_QUERY_KEY");
    expect(route).toContain("restrictTo(\"teacher\")");
    expect(route).toContain("teacherMeetingCreateSchema");
    expect(route).toContain("teacherOfficeHoursSaveSchema");
    expect(route).not.toContain("COALESCE");
  });
});
