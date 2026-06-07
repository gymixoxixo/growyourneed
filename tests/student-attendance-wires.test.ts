import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentAttendanceRouter from "../backend/routes/student/attendance";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-student-attendance-wires";
const OTHER_SCHOOL = "test-student-attendance-wires-other";

interface StudentAttendanceResponse {
  id: string;
  student_id: string;
  student_name: string | null;
  date: string;
  status: "present" | "absent" | "late" | "excused";
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const app = buildApp({
  path: "/api/student/attendance",
  router: studentAttendanceRouter,
});

function cleanStudentAttendanceTables() {
  for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
    cleanTable("attendance", schoolId);
    cleanTable("students", schoolId);
    cleanTable("users", schoolId);
  }
}

function createStudentWorkspace(
  email: string,
  options: {
    schoolId?: string;
    studentStatus?: "active" | "inactive" | "graduated" | "transferred";
    seedStudent?: boolean;
    name?: string;
  } = {},
) {
  const schoolId = options.schoolId ?? SCHOOL;
  const user = createTestUser({
    role: "student",
    school_id: schoolId,
    email,
    name: options.name ?? "Attendance Student",
  });
  const studentId = uuidv4();

  if (options.seedStudent ?? true) {
    db.prepare(
      `INSERT INTO students (
         id,
         name,
         email,
         grade,
         status,
         school_id
       ) VALUES (?, ?, ?, 'Grade 10', ?, ?)`,
    ).run(
      studentId,
      user.name,
      email,
      options.studentStatus ?? "active",
      schoolId,
    );
  }

  return { user, studentId };
}

function seedAttendance(
  overrides: {
    schoolId?: string;
    studentId: string;
    date: string;
    status: "present" | "absent" | "late" | "excused";
    notes?: string | null;
  },
) {
  const id = uuidv4();
  const schoolId = overrides.schoolId ?? SCHOOL;
  db.prepare(
    `INSERT INTO attendance (
       id,
       student_id,
       date,
       status,
       notes,
       school_id
     ) VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    overrides.studentId,
    overrides.date,
    overrides.status,
    overrides.notes ?? null,
    schoolId,
  );

  return id;
}

afterEach(() => {
  cleanStudentAttendanceTables();
});

describe("student attendance wires", () => {
  it("lists only the signed-in active student's school-scoped records with a full summary", async () => {
    cleanStudentAttendanceTables();
    const { user, studentId } = createStudentWorkspace(
      "attendance-student@test.edu",
      { name: "Primary Attendance Student" },
    );
    const { studentId: classmateId } = createStudentWorkspace(
      "attendance-classmate@test.edu",
      { name: "Classmate Attendance Student" },
    );
    const { studentId: otherSchoolStudentId } = createStudentWorkspace(
      "attendance-other-school@test.edu",
      {
        schoolId: OTHER_SCHOOL,
        name: "Other School Attendance Student",
      },
    );

    const presentId = seedAttendance({
      studentId,
      date: "2026-05-01",
      status: "present",
      notes: "On time",
    });
    const absentId = seedAttendance({
      studentId,
      date: "2026-05-02",
      status: "absent",
      notes: "Absent note",
    });
    const lateId = seedAttendance({
      studentId,
      date: "2026-05-03",
      status: "late",
    });
    const excusedId = seedAttendance({
      studentId,
      date: "2026-05-04",
      status: "excused",
    });
    seedAttendance({
      studentId: classmateId,
      date: "2026-05-04",
      status: "present",
    });
    seedAttendance({
      schoolId: OTHER_SCHOOL,
      studentId: otherSchoolStudentId,
      date: "2026-05-04",
      status: "present",
    });

    const res = await request(app)
      .get("/api/student/attendance")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    const records = res.body.data as StudentAttendanceResponse[];
    expect(records.map((record) => record.id)).toEqual([
      excusedId,
      lateId,
      absentId,
      presentId,
    ]);
    expect(records[0]).toEqual(
      expect.objectContaining({
        student_id: studentId,
        student_name: "Primary Attendance Student",
        school_id: SCHOOL,
        status: "excused",
      }),
    );
    expect(typeof records[0].updated_at).toBe("string");
    expect(res.body.summary).toEqual({
      total: 4,
      present: 1,
      absent: 1,
      late: 1,
      excused: 1,
      rate: 25,
    });
  });

  it("applies strict status and date filters", async () => {
    cleanStudentAttendanceTables();
    const { user, studentId } = createStudentWorkspace(
      "attendance-filter-student@test.edu",
    );
    const lateId = seedAttendance({
      studentId,
      date: "2026-05-02",
      status: "late",
    });
    seedAttendance({
      studentId,
      date: "2026-05-03",
      status: "present",
    });

    const filteredRes = await request(app)
      .get(
        "/api/student/attendance?status=late&date_from=2026-05-01&date_to=2026-05-02",
      )
      .set("Authorization", `Bearer ${user.token}`);

    expect(filteredRes.status).toBe(200);
    expect(
      (filteredRes.body.data as StudentAttendanceResponse[]).map(
        (record) => record.id,
      ),
    ).toEqual([lateId]);
    expect(filteredRes.body.summary).toEqual({
      total: 1,
      present: 0,
      absent: 0,
      late: 1,
      excused: 0,
      rate: 0,
    });

    const invalidStatusRes = await request(app)
      .get("/api/student/attendance?status=tardy")
      .set("Authorization", `Bearer ${user.token}`);
    expect(invalidStatusRes.status).toBe(400);

    const unknownQueryRes = await request(app)
      .get("/api/student/attendance?student_id=other-student")
      .set("Authorization", `Bearer ${user.token}`);
    expect(unknownQueryRes.status).toBe(400);

    const invalidDateRes = await request(app)
      .get("/api/student/attendance?date=2026/05/02")
      .set("Authorization", `Bearer ${user.token}`);
    expect(invalidDateRes.status).toBe(400);

    const invalidRangeRes = await request(app)
      .get("/api/student/attendance?date_from=2026-05-03&date_to=2026-05-02")
      .set("Authorization", `Bearer ${user.token}`);
    expect(invalidRangeRes.status).toBe(400);

    const unsupportedBodyRes = await request(app)
      .get("/api/student/attendance")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ status: "late" });
    expect(unsupportedBodyRes.status).toBe(400);
  });

  it("enforces student-only access and returns empty arrays for missing active student identity", async () => {
    cleanStudentAttendanceTables();
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: "attendance-admin@test.edu",
      name: "Attendance Admin",
    });
    const missingProfile = createStudentWorkspace(
      "attendance-missing-profile@test.edu",
      {
        seedStudent: false,
      },
    );
    const inactiveProfile = createStudentWorkspace(
      "attendance-inactive-profile@test.edu",
      {
        studentStatus: "inactive",
      },
    );

    const adminRes = await request(app)
      .get("/api/student/attendance")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(403);

    const missingProfileRes = await request(app)
      .get("/api/student/attendance")
      .set("Authorization", `Bearer ${missingProfile.user.token}`);
    expect(missingProfileRes.status).toBe(200);
    expect(missingProfileRes.body).toEqual({
      status: "success",
      data: [],
      summary: {
        total: 0,
        present: 0,
        absent: 0,
        late: 0,
        excused: 0,
        rate: 100,
      },
    });

    const inactiveProfileRes = await request(app)
      .get("/api/student/attendance")
      .set("Authorization", `Bearer ${inactiveProfile.user.token}`);
    expect(inactiveProfileRes.status).toBe(200);
    expect(inactiveProfileRes.body.data).toEqual([]);
    expect(inactiveProfileRes.body.summary).toEqual({
      total: 0,
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
      rate: 100,
    });
  });
});
