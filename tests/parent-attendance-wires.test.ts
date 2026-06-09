import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import {
  PARENT_ATTENDANCE_QUERY_KEY,
  type ParentAttendanceListResponse,
  useParentAttendance,
} from "../apps/web/src/hooks/parent";
import { parentAttendanceListQuerySchema } from "../backend/validations";

describe("parent attendance contract wires", () => {
  it("models parent-visible attendance as a shared success envelope", () => {
    const response: ParentAttendanceListResponse = {
      status: "success",
      data: [
        {
          id: "attendance-1",
          student_id: "student-1",
          student_name: "Student One",
          date: "2026-06-07",
          status: "present",
          notes: null,
          school_id: "school-1",
          created_at: "2026-06-07T06:00:00.000Z",
        },
      ],
      summary: {
        total: 1,
        present: 1,
        absent: 0,
        late: 0,
        rate: 100,
      },
    };

    expect(response.data[0].status).toBe("present");
    expect(PARENT_ATTENDANCE_QUERY_KEY).toEqual(["parent-attendance"]);
    expect(typeof useParentAttendance).toBe("function");
  });

  it("validates supported parent attendance filters and rejects unsupported inputs", () => {
    expect(
      parentAttendanceListQuerySchema.safeParse({
        params: {},
        query: {
          date_from: "2026-06-01",
          date_to: "2026-06-07",
          status: "late",
        },
        body: undefined,
      }).success,
    ).toBe(true);
    expect(
      parentAttendanceListQuerySchema.safeParse({
        params: {},
        query: { student_id: "not-allowed" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      parentAttendanceListQuerySchema.safeParse({
        params: {},
        query: { status: "unknown" },
        body: undefined,
      }).success,
    ).toBe(false);
  });

  it("keeps route, hook, page, and server wired to the shared contract", () => {
    const sharedContract = readFileSync("shared/parent-attendance.ts", "utf8");
    const route = readFileSync("backend/routes/parent/attendance.ts", "utf8");
    const hook = readFileSync("apps/web/src/hooks/parent/useParentAttendance.ts", "utf8");
    const page = readFileSync("apps/web/src/pages/parent/Attendance/index.tsx", "utf8");
    const server = readFileSync("backend/server.ts", "utf8");

    expect(sharedContract).toContain("interface ParentChildAttendance");
    expect(sharedContract).not.toContain("class_name");
    expect(route).toContain('restrictTo("parent")');
    expect(route).toContain("validate(parentAttendanceListQuerySchema)");
    expect(route).toContain("ParentAttendanceListResponse");
    expect(hook).toContain("ParentAttendanceListResponse");
    expect(hook).toContain("PARENT_ATTENDANCE_QUERY_KEY");
    expect(hook).not.toContain("status: string");
    expect(page).toContain("Attendance History");
    expect(page).not.toContain("r.class_name");
    expect(server).toContain('app.use("/api/parent/attendance", parentAttendanceRouter)');
  });
});
