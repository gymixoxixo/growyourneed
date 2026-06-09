import { readFileSync } from "fs";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentHealthRouter from "../backend/routes/student/health";
import type { StudentHealthRecord } from "../shared/student-health";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-health-wires";
const OTHER_SCHOOL = "test-student-health-wires-other";

const app = buildApp({
  path: "/api/student/health",
  router: studentHealthRouter,
});

function cleanStudentHealthTables() {
  for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
    db.prepare("DELETE FROM medical_records WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
  }
}

function createStudentWorkspace({
  email,
  name = "Health Student",
  schoolId = SCHOOL,
  seedStudent = true,
  studentStatus = "active",
}: {
  email: string;
  name?: string;
  schoolId?: string;
  seedStudent?: boolean;
  studentStatus?: "active" | "inactive" | "graduated" | "transferred";
}) {
  const user = createTestUser({
    role: "student",
    school_id: schoolId,
    email,
    name,
  });
  const studentId = uuidv4();

  if (seedStudent) {
    db.prepare(
      `INSERT INTO students (
         id,
         name,
         email,
         grade,
         status,
         school_id
       ) VALUES (?, ?, ?, 'Grade 10', ?, ?)`,
    ).run(studentId, name, email, studentStatus, schoolId);
  }

  return { user, studentId };
}

function seedMedicalRecord({
  schoolId = SCHOOL,
  studentId,
  allergies = "Pollen",
  medications = "Inhaler",
  conditions = "Asthma",
  immunizationsJson = JSON.stringify([{ name: "Tetanus", status: "complete" }]),
  emergencyContact = "555-1000",
  insuranceProvider = "School Health Plan",
  insuranceNumber = "SHP-42",
  bloodType = "O+",
  lastClinicVisit = "2026-05-14",
  notes = "Carry inhaler",
}: {
  schoolId?: string;
  studentId: string;
  allergies?: string | null;
  medications?: string | null;
  conditions?: string | null;
  immunizationsJson?: string | null;
  emergencyContact?: string | null;
  insuranceProvider?: string | null;
  insuranceNumber?: string | null;
  bloodType?: string | null;
  lastClinicVisit?: string | null;
  notes?: string | null;
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO medical_records (
       id,
       student_id,
       allergies,
       medications,
       conditions,
       immunizations_json,
       emergency_contact,
       insurance_provider,
       insurance_number,
       blood_type,
       last_clinic_visit,
       notes,
       school_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    studentId,
    allergies,
    medications,
    conditions,
    immunizationsJson,
    emergencyContact,
    insuranceProvider,
    insuranceNumber,
    bloodType,
    lastClinicVisit,
    notes,
    schoolId,
  );
  return id;
}

afterEach(() => {
  cleanStudentHealthTables();
});

describe("student health wires", () => {
  it("returns only the signed-in active student's school-scoped health record", async () => {
    cleanStudentHealthTables();
    const { user, studentId } = createStudentWorkspace({
      email: "student-health-primary@test.edu",
      name: "Primary Health Student",
    });
    const { studentId: classmateId } = createStudentWorkspace({
      email: "student-health-classmate@test.edu",
      name: "Classmate Health Student",
    });
    const { studentId: otherSchoolStudentId } = createStudentWorkspace({
      email: "student-health-other-school@test.edu",
      name: "Other School Health Student",
      schoolId: OTHER_SCHOOL,
    });
    const recordId = seedMedicalRecord({ studentId });
    seedMedicalRecord({
      studentId: classmateId,
      allergies: "Peanuts",
      notes: "Classmate record",
    });
    seedMedicalRecord({
      schoolId: OTHER_SCHOOL,
      studentId: otherSchoolStudentId,
      allergies: "Other school",
      notes: "Other school record",
    });

    const res = await request(app)
      .get("/api/student/health")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    const record = res.body.data as StudentHealthRecord;
    expect(record).toEqual(
      expect.objectContaining({
        id: recordId,
        student_id: studentId,
        student_name: "Primary Health Student",
        allergies: "Pollen",
        medications: "Inhaler",
        conditions: "Asthma",
        immunizations: [
          {
            name: "Tetanus",
            status: "complete",
            date: null,
            notes: null,
          },
        ],
        has_immunization_record: true,
        emergency_contact: "555-1000",
        insurance_provider: "School Health Plan",
        insurance_number: "SHP-42",
        blood_type: "O+",
        last_clinic_visit: "2026-05-14",
        notes: "Carry inhaler",
        school_id: SCHOOL,
      }),
    );
  });

  it("keeps parsed immunization data in the student health API and page contract", async () => {
    cleanStudentHealthTables();
    const { user, studentId } = createStudentWorkspace({
      email: "student-health-immunizations@test.edu",
    });
    seedMedicalRecord({
      studentId,
      immunizationsJson: "MMR; Tdap",
    });

    const res = await request(app)
      .get("/api/student/health")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    const record = res.body.data as StudentHealthRecord;
    expect(record.immunizations).toEqual([
      {
        name: "MMR",
        status: null,
        date: null,
        notes: null,
      },
      {
        name: "Tdap",
        status: null,
        date: null,
        notes: null,
      },
    ]);
    expect(record.has_immunization_record).toBe(true);

    const page = readFileSync("apps/web/src/pages/student/Health/index.tsx", "utf8");
    expect(page).toContain("record?.immunizations ?? []");
    expect(page).toContain("record?.has_immunization_record ?? false");
    expect(page).not.toContain("parseImmunizationEntries(record");
    expect(page).not.toContain("hasImmunizationRecord(record");
  });

  it("returns null for missing inactive or unrecorded active student health records", async () => {
    cleanStudentHealthTables();
    const missingProfile = createStudentWorkspace({
      email: "student-health-missing@test.edu",
      seedStudent: false,
    });
    const inactiveProfile = createStudentWorkspace({
      email: "student-health-inactive@test.edu",
      studentStatus: "inactive",
    });
    const unrecordedProfile = createStudentWorkspace({
      email: "student-health-unrecorded@test.edu",
    });
    seedMedicalRecord({
      studentId: inactiveProfile.studentId,
      allergies: "Inactive allergy",
    });

    const missingRes = await request(app)
      .get("/api/student/health")
      .set("Authorization", `Bearer ${missingProfile.user.token}`);
    expect(missingRes.status).toBe(200);
    expect(missingRes.body).toEqual({ status: "success", data: null });

    const inactiveRes = await request(app)
      .get("/api/student/health")
      .set("Authorization", `Bearer ${inactiveProfile.user.token}`);
    expect(inactiveRes.status).toBe(200);
    expect(inactiveRes.body).toEqual({ status: "success", data: null });

    const unrecordedRes = await request(app)
      .get("/api/student/health")
      .set("Authorization", `Bearer ${unrecordedProfile.user.token}`);
    expect(unrecordedRes.status).toBe(200);
    expect(unrecordedRes.body).toEqual({ status: "success", data: null });
  });

  it("rejects query filters and enforces student-only access", async () => {
    cleanStudentHealthTables();
    const { user } = createStudentWorkspace({
      email: "student-health-validation@test.edu",
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: "student-health-admin@test.edu",
      name: "Student Health Admin",
    });

    const studentFilterRes = await request(app)
      .get("/api/student/health?student_id=someone-else")
      .set("Authorization", `Bearer ${user.token}`);
    expect(studentFilterRes.status).toBe(400);

    const includeFilterRes = await request(app)
      .get("/api/student/health?include=insurance")
      .set("Authorization", `Bearer ${user.token}`);
    expect(includeFilterRes.status).toBe(400);

    const unsupportedBodyRes = await request(app)
      .get("/api/student/health")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ include: "insurance" });
    expect(unsupportedBodyRes.status).toBe(400);

    const adminRes = await request(app)
      .get("/api/student/health")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(403);
  });
});
