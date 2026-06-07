import { describe, expect, it } from "vitest";
import { studentTransportQuerySchema } from "../backend/validations";
import {
  STUDENT_TRANSPORT_QUERY_KEY,
  type StudentTransportResponse,
} from "../src/hooks/student/useStudentTransport";
import {
  getSafeStudentTransportDriverPhone,
  getStudentTransportDriverPhoneHref,
  studentTransportAssignmentStatuses,
  studentTransportDriverPhoneMaxLength,
  studentTransportRouteStatuses,
} from "../shared/student-transport";

describe("student transport contracts", () => {
  it("uses the student-specific transport query key", () => {
    expect(STUDENT_TRANSPORT_QUERY_KEY).toEqual(["student-transport"]);
  });

  it("keeps transport status unions aligned with route rows", () => {
    expect(studentTransportAssignmentStatuses).toEqual([
      "active",
      "paused",
      "inactive",
    ]);
    expect(studentTransportRouteStatuses).toEqual([
      "active",
      "inactive",
      "maintenance",
    ]);
  });

  it("keeps transport driver phone links restricted to dialable phone values", () => {
    expect(studentTransportDriverPhoneMaxLength).toBe(40);
    expect(getSafeStudentTransportDriverPhone(" +1 (555) 170-0000 ")).toBe(
      "+1 (555) 170-0000",
    );
    expect(getStudentTransportDriverPhoneHref("+1 (555) 170-0000")).toBe(
      "tel:+15551700000",
    );
    expect(getSafeStudentTransportDriverPhone("555-1700")).toBe("555-1700");
    expect(getStudentTransportDriverPhoneHref("555-1700")).toBe("tel:5551700");
    expect(
      getSafeStudentTransportDriverPhone("javascript:alert(1)"),
    ).toBeNull();
    expect(getSafeStudentTransportDriverPhone("tel:5551700")).toBeNull();
    expect(getSafeStudentTransportDriverPhone("12")).toBeNull();
    expect(
      getSafeStudentTransportDriverPhone(
        "1".repeat(studentTransportDriverPhoneMaxLength + 1),
      ),
    ).toBeNull();
    expect(getStudentTransportDriverPhoneHref(null)).toBeNull();
  });

  it("models transport as a nullable success envelope", () => {
    const response: StudentTransportResponse = {
      status: "success",
      data: null,
    };

    expect(response.data).toBeNull();
  });

  it("rejects unsupported filters and body input", () => {
    expect(
      studentTransportQuerySchema.safeParse({
        query: {},
        body: undefined,
      }).success,
    ).toBe(true);
    expect(
      studentTransportQuerySchema.safeParse({
        query: { include: "route" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      studentTransportQuerySchema.safeParse({
        query: {},
        body: { include: "route" },
      }).success,
    ).toBe(false);
  });
});
