import { describe, expect, it } from "vitest";
import {
  ATTENDANCE_STATUSES,
  parseAttendanceStatusFilter,
} from "../backend/services/attendance-access";
import { studentAttendanceListQuerySchema } from "../backend/validations";
import {
  studentAttendanceStatuses,
  type StudentAttendanceListResponse,
  type StudentAttendanceRecord,
  type StudentAttendanceSummary,
} from "../shared/student-attendance";
import { STUDENT_ATTENDANCE_QUERY_KEY } from "../src/hooks/student/useStudentAttendance";

const attendanceId = "11111111-1111-4111-8111-111111111111";
const studentId = "22222222-2222-4222-8222-222222222222";

function buildAttendanceRecord(): StudentAttendanceRecord {
  return {
    id: attendanceId,
    student_id: studentId,
    student_name: "Attendance Student",
    date: "2026-06-04",
    status: "present",
    notes: null,
    school_id: "school-1",
    created_at: "2026-06-04T10:00:00.000Z",
    updated_at: "2026-06-04T10:00:00.000Z",
  };
}

function buildSummary(): StudentAttendanceSummary {
  return {
    total: 1,
    present: 1,
    absent: 0,
    late: 0,
    excused: 0,
    rate: 100,
  };
}

describe("student attendance contracts", () => {
  it("keeps attendance statuses, query key, and response envelope shared", () => {
    expect(STUDENT_ATTENDANCE_QUERY_KEY).toEqual(["student-attendance"]);
    expect(Array.from(studentAttendanceStatuses)).toEqual([
      "present",
      "absent",
      "late",
      "excused",
    ]);

    const record = buildAttendanceRecord();
    const summary = buildSummary();
    const response = {
      status: "success",
      data: [record],
      summary,
    } satisfies StudentAttendanceListResponse;

    expect(response.data[0].status).toBe("present");
    expect(response.summary.rate).toBe(100);
  });

  it("keeps attendance list validation strict and aligned with shared statuses", () => {
    expect(
      studentAttendanceListQuerySchema.safeParse({
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentAttendanceListQuerySchema.safeParse({
        query: {
          date: "2026-06-04",
          date_from: "2026-06-01",
          date_to: "2026-06-30",
          status: "late",
        },
        body: {},
      }).success,
    ).toBe(true);

    for (const status of studentAttendanceStatuses) {
      expect(
        studentAttendanceListQuerySchema.safeParse({
          query: { status },
          body: {},
        }).success,
      ).toBe(true);
    }

    expect(
      studentAttendanceListQuerySchema.safeParse({
        query: { status: "tardy" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentAttendanceListQuerySchema.safeParse({
        query: { date: "2026/06/04" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentAttendanceListQuerySchema.safeParse({
        query: { date_from: "2026-06-30", date_to: "2026-06-01" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentAttendanceListQuerySchema.safeParse({
        query: { student_id: studentId },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentAttendanceListQuerySchema.safeParse({
        query: {},
        body: { status: "late" },
      }).success,
    ).toBe(false);
  });

  it("keeps backend attendance filters aligned with shared student statuses", () => {
    expect(ATTENDANCE_STATUSES).toEqual([...studentAttendanceStatuses]);

    for (const status of studentAttendanceStatuses) {
      expect(parseAttendanceStatusFilter(status)).toBe(status);
    }

    expect(parseAttendanceStatusFilter(undefined)).toBeUndefined();
    expect(() => parseAttendanceStatusFilter("tardy")).toThrow(
      "Invalid attendance status",
    );
  });
});
