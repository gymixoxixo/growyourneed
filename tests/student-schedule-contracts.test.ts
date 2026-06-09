import { describe, expect, it } from "vitest";
import {
  STUDENT_SCHEDULE_QUERY_KEY,
  type StudentScheduleListResponse,
  studentScheduleDays,
} from "../apps/web/src/hooks/student/useStudentSchedule";
import { studentScheduleListQuerySchema } from "../backend/validations";

describe("student schedule contracts", () => {
  it("uses the student-specific schedule query key", () => {
    expect(STUDENT_SCHEDULE_QUERY_KEY).toEqual(["student-schedule"]);
  });

  it("keeps schedule days ordered for timetable rendering and SQL sorting", () => {
    expect(studentScheduleDays).toEqual([
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
      "sunday",
    ]);
  });

  it("models the list response as a success envelope", () => {
    const response: StudentScheduleListResponse = {
      status: "success",
      data: [
        {
          id: "slot-1",
          course_id: "course-1",
          course_name: "Biology",
          teacher_id: "teacher-1",
          teacher_name: "Teacher One",
          room: "Room 101",
          day_of_week: "monday",
          period: 1,
          start_time: "08:00",
          end_time: "08:45",
          school_id: "school-1",
          created_at: "2026-02-01T00:00:00.000Z",
          updated_at: "2026-02-02T00:00:00.000Z",
        },
      ],
    };

    expect(response.data[0].day_of_week).toBe("monday");
  });

  it("rejects unexpected query and body input", () => {
    expect(
      studentScheduleListQuerySchema.safeParse({
        query: {},
        body: undefined,
      }).success,
    ).toBe(true);
    expect(
      studentScheduleListQuerySchema.safeParse({
        query: { day_of_week: "monday" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      studentScheduleListQuerySchema.safeParse({
        query: {},
        body: { day_of_week: "monday" },
      }).success,
    ).toBe(false);
  });
});
