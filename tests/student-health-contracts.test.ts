import { describe, expect, it } from "vitest";
import { STUDENT_HEALTH_QUERY_KEY } from "../apps/web/src/hooks/student/useStudentHealth";
import { studentHealthQuerySchema } from "../backend/validations";
import type { StudentHealthRecord, StudentHealthResponse } from "../shared/student-health";

const healthId = "11111111-1111-4111-8111-111111111111";
const studentId = "22222222-2222-4222-8222-222222222222";

function buildHealthRecord(): StudentHealthRecord {
  return {
    id: healthId,
    student_id: studentId,
    student_name: "Health Student",
    allergies: "Pollen",
    medications: "Inhaler",
    conditions: "Asthma",
    immunizations_json: '[{"name":"Tetanus","status":"complete"}]',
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
    school_id: "school-1",
    created_at: "2026-06-04T10:00:00.000Z",
    updated_at: "2026-06-04T10:00:00.000Z",
  };
}

describe("student health contracts", () => {
  it("keeps health query key and nullable response envelope shared", () => {
    expect(STUDENT_HEALTH_QUERY_KEY).toEqual(["student-health"]);

    const record = buildHealthRecord();
    const recordResponse = {
      status: "success",
      data: record,
    } satisfies StudentHealthResponse;
    const emptyResponse = {
      status: "success",
      data: null,
    } satisfies StudentHealthResponse;

    expect(recordResponse.data?.blood_type).toBe("O+");
    expect(emptyResponse.data).toBeNull();
  });

  it("keeps health query validation strict", () => {
    expect(
      studentHealthQuerySchema.safeParse({
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentHealthQuerySchema.safeParse({
        query: { student_id: studentId },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentHealthQuerySchema.safeParse({
        query: { include: "insurance" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentHealthQuerySchema.safeParse({
        query: {},
        body: { include: "insurance" },
      }).success,
    ).toBe(false);
  });

  it("keeps student health immunizations parsed by the API contract", () => {
    const record = buildHealthRecord();

    expect(record.immunizations).toEqual([
      {
        name: "Tetanus",
        status: "complete",
        date: null,
        notes: null,
      },
    ]);
    expect(record.has_immunization_record).toBe(true);
  });
});
