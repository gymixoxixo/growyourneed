import { describe, expect, it } from "vitest";
import { studentVirtualSessionListQuerySchema } from "../backend/validations";
import {
  STUDENT_VIRTUAL_SESSIONS_QUERY_KEY,
  type StudentVirtualSessionListResponse,
} from "../src/hooks/student/useStudentVirtualSessions";
import {
  getSafeStudentVirtualSessionUrl,
  groupStudentVirtualSessionsForView,
  studentVirtualSessionStatuses,
  type StudentVirtualSession,
} from "../shared/student-virtual-sessions";

function sessionFixture(
  id: string,
  status: StudentVirtualSession["status"],
  scheduledAt: string,
): StudentVirtualSession {
  return {
    id,
    course_id: "course-1",
    course_name: "Biology",
    teacher_id: "teacher-1",
    teacher_name: "Teacher One",
    title: `${status} session`,
    session_url: "https://class.example.test/session",
    has_join_url: true,
    scheduled_at: scheduledAt,
    duration_minutes: 45,
    status,
    school_id: "school-1",
    created_at: "2026-06-01T10:00:00.000Z",
    updated_at: "2026-06-01T10:00:00.000Z",
  };
}

describe("student virtual session contracts", () => {
  it("uses the student-specific virtual sessions query key", () => {
    expect(STUDENT_VIRTUAL_SESSIONS_QUERY_KEY).toEqual([
      "student-virtual-sessions",
    ]);
  });

  it("keeps virtual session statuses aligned with route rows", () => {
    expect(studentVirtualSessionStatuses).toEqual([
      "upcoming",
      "live",
      "ended",
      "cancelled",
    ]);
  });

  it("groups active and historical sessions without duplicating live sessions as upcoming", () => {
    const live = sessionFixture(
      "live-1",
      "live",
      "2026-06-07T14:00:00.000Z",
    );
    const upcoming = sessionFixture(
      "upcoming-1",
      "upcoming",
      "2026-06-08T14:00:00.000Z",
    );
    const ended = sessionFixture(
      "ended-1",
      "ended",
      "2026-05-01T14:00:00.000Z",
    );
    const cancelled = sessionFixture(
      "cancelled-1",
      "cancelled",
      "2026-05-02T14:00:00.000Z",
    );

    const groups = groupStudentVirtualSessionsForView(
      [live, upcoming],
      [live, upcoming, ended, cancelled],
    );

    expect(groups.live.map((session) => session.id)).toEqual(["live-1"]);
    expect(groups.upcoming.map((session) => session.id)).toEqual([
      "upcoming-1",
    ]);
    expect(groups.past.map((session) => session.id)).toEqual([
      "ended-1",
      "cancelled-1",
    ]);
  });

  it("keeps virtual session join URLs restricted to safe URL forms", () => {
    expect(getSafeStudentVirtualSessionUrl("/live/virtual/internal")).toBe(
      "/live/virtual/internal",
    );
    expect(
      getSafeStudentVirtualSessionUrl(" https://class.example.test/session "),
    ).toBe("https://class.example.test/session");
    expect(getSafeStudentVirtualSessionUrl("//evil.example.test/class")).toBeNull();
    expect(getSafeStudentVirtualSessionUrl("javascript:alert(1)")).toBeNull();
    expect(getSafeStudentVirtualSessionUrl("")).toBeNull();
    expect(getSafeStudentVirtualSessionUrl(null)).toBeNull();
  });

  it("models virtual sessions as a success envelope", () => {
    const response: StudentVirtualSessionListResponse = {
      status: "success",
      data: [],
    };

    expect(response.data).toEqual([]);
  });

  it("rejects unsupported filters and body input", () => {
    expect(
      studentVirtualSessionListQuerySchema.safeParse({
        query: {},
        body: undefined,
      }).success,
    ).toBe(true);
    expect(
      studentVirtualSessionListQuerySchema.safeParse({
        query: { status: "live" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      studentVirtualSessionListQuerySchema.safeParse({
        query: {},
        body: { status: "live" },
      }).success,
    ).toBe(false);
  });
});
