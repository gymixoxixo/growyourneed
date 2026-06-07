import fs from "fs";
import path from "path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import parentAbsencesRouter from "../backend/routes/parent/absences";
import {
  parentAbsenceNotesMaxLength,
  parentAbsenceReasons,
  parentAbsenceStatuses,
  type ParentAbsenceReport,
  type ParentAbsenceReportEmptyResponse,
  type ParentAbsenceReportResponse,
  type ParentAbsenceReportsResponse,
} from "../shared/parent-absences";
import { PARENT_ABSENCES_QUERY_KEY } from "../src/hooks/parent/useParentAbsences";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-parent-safe-arrival-${RUN_ID}`;
const OTHER_SCHOOL = `test-parent-safe-arrival-other-${RUN_ID}`;
const reportId = "11111111-1111-4111-8111-111111111111";

let app: ReturnType<typeof buildApp>;

interface StudentSeed {
  id?: string;
  schoolId: string;
  parentEmail: string;
  name: string;
}

function seedStudent({ id = uuidv4(), schoolId, parentEmail, name }: StudentSeed) {
  db.prepare(
    `INSERT INTO students (
       id,
       name,
       email,
       grade,
       status,
       parent_name,
       parent_email,
       school_id
     ) VALUES (?, ?, ?, 'Grade 4', 'active', 'Safe Arrival Parent', ?, ?)`,
  ).run(id, name, `${id}@student.test`, parentEmail, schoolId);

  return id;
}

function linkGuardian({
  parentId,
  parentEmail,
  studentId,
  schoolId,
}: {
  parentId: string;
  parentEmail: string;
  studentId: string;
  schoolId: string;
}) {
  db.prepare(
    `INSERT INTO guardian_student_relationships (
       id,
       school_id,
       student_id,
       guardian_user_id,
       guardian_email,
       guardian_name,
       relationship,
       status
     ) VALUES (?, ?, ?, ?, ?, 'Safe Arrival Parent', 'parent', 'active')`,
  ).run(uuidv4(), schoolId, studentId, parentId, parentEmail);
}

function seedReport({
  parentId,
  studentId,
  schoolId,
  status = "pending",
  absenceDate = "2026-06-08",
}: {
  parentId: string;
  studentId: string;
  schoolId: string;
  status?: ParentAbsenceReport["status"];
  absenceDate?: string;
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO parent_absence_reports (
       id,
       student_id,
       parent_id,
       absence_date,
       reason,
       notes,
       status,
       school_id
     ) VALUES (?, ?, ?, ?, 'sick', 'Seeded absence note', ?, ?)`,
  ).run(id, studentId, parentId, absenceDate, status, schoolId);

  return id;
}

function buildReport(): ParentAbsenceReport {
  return {
    id: reportId,
    student_id: "student-1",
    student_name: "Safe Arrival Student",
    parent_id: "parent-1",
    absence_date: "2026-06-08",
    reason: "sick",
    notes: "Doctor visit",
    status: "pending",
    confirmed_by: null,
    school_id: SCHOOL,
    created_at: "2026-06-07T10:00:00.000Z",
    updated_at: "2026-06-07T10:00:00.000Z",
  };
}

function cleanSafeArrivalTables() {
  db.prepare(
    `DELETE FROM parent_absence_reports
     WHERE school_id IN (?, ?)
        OR parent_id IN (
          SELECT id FROM users WHERE school_id IN (?, ?)
        )`,
  ).run(SCHOOL, OTHER_SCHOOL, SCHOOL, OTHER_SCHOOL);
  db.prepare(
    "DELETE FROM guardian_student_relationships WHERE school_id IN (?, ?)",
  ).run(SCHOOL, OTHER_SCHOOL);
  db.prepare("DELETE FROM students WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
  db.prepare("DELETE FROM users WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
}

describe("parent Safe Arrival wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/parent/absences",
      router: parentAbsencesRouter,
    });
  });

  afterEach(() => {
    cleanSafeArrivalTables();
  });

  it("keeps parent absence contracts typed and shared", () => {
    expect(PARENT_ABSENCES_QUERY_KEY).toEqual(["parent-absences"]);
    expect(Array.from(parentAbsenceReasons)).toEqual([
      "sick",
      "family",
      "appointment",
      "emergency",
      "travel",
      "other",
    ]);
    expect(Array.from(parentAbsenceStatuses)).toEqual([
      "pending",
      "confirmed",
      "rejected",
    ]);
    expect(parentAbsenceNotesMaxLength).toBe(500);

    const report = buildReport();
    const listResponse = {
      status: "success",
      data: [report],
    } satisfies ParentAbsenceReportsResponse;
    const reportResponse = {
      status: "success",
      data: report,
    } satisfies ParentAbsenceReportResponse;
    const emptyResponse = {
      status: "success",
      data: null,
    } satisfies ParentAbsenceReportEmptyResponse;

    expect(listResponse.data[0].reason).toBe("sick");
    expect(reportResponse.data.status).toBe("pending");
    expect(emptyResponse.data).toBeNull();
  });

  it("lets parents create, list, and cancel only their own school-scoped reports", async () => {
    cleanSafeArrivalTables();
    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `safe-arrival-parent-${RUN_ID}@test.edu`,
      name: "Safe Arrival Parent",
    });
    const otherParent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `safe-arrival-other-parent-${RUN_ID}@test.edu`,
      name: "Other Safe Arrival Parent",
    });
    const crossSchoolParent = createTestUser({
      role: "parent",
      school_id: OTHER_SCHOOL,
      email: `safe-arrival-cross-parent-${RUN_ID}@test.edu`,
      name: "Cross School Parent",
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `safe-arrival-admin-${RUN_ID}@test.edu`,
      name: "Safe Arrival Admin",
    });

    const studentId = seedStudent({
      schoolId: SCHOOL,
      parentEmail: parent.email,
      name: "Safe Arrival Student",
    });
    const otherStudentId = seedStudent({
      schoolId: SCHOOL,
      parentEmail: otherParent.email,
      name: "Other Safe Arrival Student",
    });
    const crossSchoolStudentId = seedStudent({
      schoolId: OTHER_SCHOOL,
      parentEmail: crossSchoolParent.email,
      name: "Cross School Student",
    });

    linkGuardian({
      parentId: parent.id,
      parentEmail: parent.email,
      studentId,
      schoolId: SCHOOL,
    });
    linkGuardian({
      parentId: otherParent.id,
      parentEmail: otherParent.email,
      studentId: otherStudentId,
      schoolId: SCHOOL,
    });
    linkGuardian({
      parentId: crossSchoolParent.id,
      parentEmail: crossSchoolParent.email,
      studentId: crossSchoolStudentId,
      schoolId: OTHER_SCHOOL,
    });

    const createRes = await request(app)
      .post("/api/parent/absences")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        student_id: studentId,
        absence_date: "2026-06-08",
        reason: "appointment",
        notes: "  Doctor appointment  ",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.status).toBe("success");
    const created = createRes.body.data as ParentAbsenceReport;
    expect(created).toEqual(
      expect.objectContaining({
        student_id: studentId,
        student_name: "Safe Arrival Student",
        parent_id: parent.id,
        absence_date: "2026-06-08",
        reason: "appointment",
        notes: "Doctor appointment",
        status: "pending",
        school_id: SCHOOL,
      }),
    );

    const otherReportId = seedReport({
      parentId: otherParent.id,
      studentId: otherStudentId,
      schoolId: SCHOOL,
      absenceDate: "2026-06-09",
    });
    const crossSchoolReportId = seedReport({
      parentId: crossSchoolParent.id,
      studentId: crossSchoolStudentId,
      schoolId: OTHER_SCHOOL,
      absenceDate: "2026-06-10",
    });

    const listRes = await request(app)
      .get("/api/parent/absences")
      .set("Authorization", `Bearer ${parent.token}`);

    expect(listRes.status).toBe(200);
    const reportIds = (listRes.body.data as ParentAbsenceReport[]).map(
      (report) => report.id,
    );
    expect(reportIds).toEqual([created.id]);
    expect(reportIds).not.toContain(otherReportId);
    expect(reportIds).not.toContain(crossSchoolReportId);

    const otherParentDelete = await request(app)
      .delete(`/api/parent/absences/${created.id}`)
      .set("Authorization", `Bearer ${otherParent.token}`);
    expect(otherParentDelete.status).toBe(404);

    const crossSchoolDelete = await request(app)
      .delete(`/api/parent/absences/${created.id}`)
      .set("Authorization", `Bearer ${crossSchoolParent.token}`);
    expect(crossSchoolDelete.status).toBe(404);

    const adminList = await request(app)
      .get("/api/parent/absences")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminList.status).toBe(403);

    const deleteRes = await request(app)
      .delete(`/api/parent/absences/${created.id}`)
      .set("Authorization", `Bearer ${parent.token}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({ status: "success", data: null });

    const deleted = db
      .prepare("SELECT id FROM parent_absence_reports WHERE id = ?")
      .get(created.id);
    expect(deleted).toBeUndefined();
  });

  it("rejects invalid, duplicate, unauthorized, and non-pending absence actions", async () => {
    cleanSafeArrivalTables();
    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `safe-arrival-validation-parent-${RUN_ID}@test.edu`,
      name: "Safe Arrival Validation Parent",
    });
    const otherParent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `safe-arrival-validation-other-${RUN_ID}@test.edu`,
      name: "Safe Arrival Validation Other",
    });
    const studentId = seedStudent({
      schoolId: SCHOOL,
      parentEmail: parent.email,
      name: "Validation Student",
    });
    const unrelatedStudentId = seedStudent({
      schoolId: SCHOOL,
      parentEmail: otherParent.email,
      name: "Unrelated Validation Student",
    });

    linkGuardian({
      parentId: parent.id,
      parentEmail: parent.email,
      studentId,
      schoolId: SCHOOL,
    });
    linkGuardian({
      parentId: otherParent.id,
      parentEmail: otherParent.email,
      studentId: unrelatedStudentId,
      schoolId: SCHOOL,
    });

    const invalidReason = await request(app)
      .post("/api/parent/absences")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        student_id: studentId,
        absence_date: "2026-06-08",
        reason: "vacation",
      });
    expect(invalidReason.status).toBe(400);

    const invalidNotes = await request(app)
      .post("/api/parent/absences")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        student_id: studentId,
        absence_date: "2026-06-08",
        reason: "sick",
        notes: "x".repeat(parentAbsenceNotesMaxLength + 1),
      });
    expect(invalidNotes.status).toBe(400);

    const unauthorizedStudent = await request(app)
      .post("/api/parent/absences")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        student_id: unrelatedStudentId,
        absence_date: "2026-06-08",
        reason: "sick",
      });
    expect(unauthorizedStudent.status).toBe(403);

    const createRes = await request(app)
      .post("/api/parent/absences")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        student_id: studentId,
        absence_date: "2026-06-08",
        reason: "sick",
      });
    expect(createRes.status).toBe(201);

    const duplicateRes = await request(app)
      .post("/api/parent/absences")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        student_id: studentId,
        absence_date: "2026-06-08",
        reason: "other",
      });
    expect(duplicateRes.status).toBe(409);

    const confirmedReportId = seedReport({
      parentId: parent.id,
      studentId,
      schoolId: SCHOOL,
      status: "confirmed",
      absenceDate: "2026-06-09",
    });

    const cancelConfirmed = await request(app)
      .delete(`/api/parent/absences/${confirmedReportId}`)
      .set("Authorization", `Bearer ${parent.token}`);
    expect(cancelConfirmed.status).toBe(400);
  });

  it("keeps Safe Arrival frontend on typed hooks, shared constants, and modal cancellation", () => {
    const page = fs.readFileSync(
      path.join(process.cwd(), "src/pages/parent/SafeArrival/index.tsx"),
      "utf8",
    );
    const hook = fs.readFileSync(
      path.join(process.cwd(), "src/hooks/parent/useParentAbsences.ts"),
      "utf8",
    );
    const barrel = fs.readFileSync(
      path.join(process.cwd(), "src/hooks/parent/index.ts"),
      "utf8",
    );
    const route = fs.readFileSync(
      path.join(process.cwd(), "backend/routes/parent/absences.ts"),
      "utf8",
    );
    const nativeConfirmCall = ["window", "confirm"].join(".");
    const nativePromptCall = ["window", "prompt"].join(".");

    expect(page).toContain("ConfirmModal");
    expect(page).toContain("ParentDataErrorState");
    expect(page).toContain("parentAbsenceReasons");
    expect(page).toContain("useReportAbsence");
    expect(page).toContain("useCancelAbsence");
    expect(page).toContain("reportsQuery.isError");
    expect(page).toContain("childrenQuery.isError");
    expect(page).not.toContain(nativeConfirmCall);
    expect(page).not.toContain(nativePromptCall);
    expect(hook).toContain("PARENT_ABSENCES_QUERY_KEY");
    expect(hook).toContain("ParentAbsenceReportsResponse");
    expect(hook).toContain("useSchoolLiveUpdates");
    expect(hook).toContain("/parent/absences");
    expect(barrel).toContain('export * from "./useParentAbsences"');
    expect(route).toContain("Parent access required");
    expect(route).toContain("parentAbsenceReasons");
    expect(route).toContain("ParentAbsenceReportResponse");
  });
});
