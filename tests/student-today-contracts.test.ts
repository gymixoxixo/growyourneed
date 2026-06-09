import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import {
  STUDENT_TODAY_QUERY_KEY,
  type StudentTodayResponse,
} from "../apps/web/src/hooks/student/useStudentToday";
import { studentTodayQuerySchema } from "../backend/validations";
import { studentTodayDeadlineTypes } from "../shared/student-today";

describe("student today contracts", () => {
  it("uses the student-specific today query key", () => {
    expect(STUDENT_TODAY_QUERY_KEY).toEqual(["student-today"]);
  });

  it("keeps deadline types aligned with dashboard rendering", () => {
    expect(studentTodayDeadlineTypes).toEqual(["assignment", "exam"]);
  });

  it("models today as a dashboard success envelope", () => {
    const response: StudentTodayResponse = {
      status: "success",
      data: {
        generated_at: "2026-01-01T00:00:00.000Z",
        profile: null,
        summary: {
          pending_assignments: 0,
          overdue_assignments: 0,
          unread_messages: 0,
          today_classes: 0,
          upcoming_exams_30d: 0,
          average_score: null,
          attendance_rate: 100,
        },
        today_classes: [],
        upcoming_deadlines: [],
      },
    };

    expect(response.data.summary.attendance_rate).toBe(100);
  });

  it("uses the shared attendance status row contract for the summary rate", () => {
    const routeSource = readFileSync("backend/routes/student/today.ts", "utf8");

    expect(routeSource).toContain("type AttendanceStatusRow");
    expect(routeSource).toContain("calculateAttendanceSummary(rows).rate");
    expect(routeSource).not.toContain("interface AttendanceStatusRow");
    expect(routeSource).not.toContain("status: string;");
  });

  it("rejects unsupported filters and body input", () => {
    expect(
      studentTodayQuerySchema.safeParse({
        query: {},
        body: undefined,
      }).success,
    ).toBe(true);
    expect(
      studentTodayQuerySchema.safeParse({
        query: { student_id: "student-1" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      studentTodayQuerySchema.safeParse({
        query: {},
        body: { include: "assignments" },
      }).success,
    ).toBe(false);
  });
});
