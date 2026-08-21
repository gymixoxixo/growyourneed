import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import {
  PARENT_SCHEDULE_QUERY_KEY,
  type ParentScheduleListResponse,
  useParentSchedule,
} from "../apps/web/src/hooks/parent";
import { parentScheduleListSchema } from "../backend/validations";

describe("parent schedule contract wires", () => {
  it("models linked-child timetable slots as a shared success envelope", () => {
    const response: ParentScheduleListResponse = {
      status: "success",
      data: [
        {
          id: "slot-1",
          student_id: "student-1",
          student_name: "Student One",
          course_id: "course-1",
          course_name: "Algebra",
          teacher_id: "teacher-1",
          teacher_name: "Teacher One",
          room: "Room 12",
          day_of_week: "monday",
          period: 1,
          start_time: "08:00",
          end_time: "08:45",
          school_id: "school-1",
          created_at: "2026-06-07T06:00:00.000Z",
        },
      ],
    };

    expect(response.data[0].day_of_week).toBe("monday");
    expect(response.data[0].period).toBe(1);
    expect(PARENT_SCHEDULE_QUERY_KEY).toEqual(["parent-schedule"]);
    expect(typeof useParentSchedule).toBe("function");
  });

  it("rejects unsupported parent schedule request inputs", () => {
    expect(
      parentScheduleListSchema.safeParse({
        params: {},
        query: {},
        body: undefined,
      }).success,
    ).toBe(true);
    expect(
      parentScheduleListSchema.safeParse({
        params: {},
        query: { day_of_week: "monday" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      parentScheduleListSchema.safeParse({
        params: {},
        query: {},
        body: { student_id: "student-1" },
      }).success,
    ).toBe(false);
  });

  it("keeps route, hook, dashboard, and server wired to the shared contract", () => {
    const sharedContract = readFileSync("shared/parent-schedule.ts", "utf8");
    const route = readFileSync("backend/routes/parent/schedule.ts", "utf8");
    const hook = readFileSync("apps/web/src/hooks/parent/useParentSchedule.ts", "utf8");
    const dashboard = readFileSync("apps/web/src/pages/parent/Dashboard/index.tsx", "utf8");
    const server = readFileSync("backend/server.ts", "utf8");

    expect(sharedContract).toContain("interface ParentScheduleSlot");
    expect(route).toContain('restrictTo("parent")');
    expect(route).toContain("validate(parentScheduleListSchema)");
    expect(route).toContain("ParentScheduleListResponse");
    expect(hook).toContain("ParentScheduleListResponse");
    expect(hook).toContain("PARENT_SCHEDULE_QUERY_KEY");
    expect(hook).not.toContain("status: string");
    expect(dashboard).toContain("useParentSchedule");
    expect(server).toContain('app.use("/api/parent/schedule", parentScheduleRouter)');
  });
});
