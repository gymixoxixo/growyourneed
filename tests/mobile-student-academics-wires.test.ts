import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

describe("mobile student academics workflow wiring", () => {
  it("uses shared student academic contracts for the native student academics workflow", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('from "../shared/student-assignments"');
    expect(app).toContain('from "../shared/student-attendance"');
    expect(app).toContain('from "../shared/student-exams"');
    expect(app).toContain('from "../shared/student-grades"');
    expect(app).toContain('from "../shared/student-transcript-requests"');
    expect(app).toContain("StudentAssignment");
    expect(app).toContain("StudentAttendanceSummary");
    expect(app).toContain("StudentExamResult");
    expect(app).toContain("StudentGrade");
    expect(app).toContain("StudentTranscriptRequestPayload");
  });

  it("parses academic rows and attendance summary through strict status contracts", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain("function parseStudentAssignment");
    expect(app).toContain("function parseStudentGrade");
    expect(app).toContain("function parseStudentAttendanceRecord");
    expect(app).toContain("function parseStudentAttendancePayload");
    expect(app).toContain("function parseStudentExam");
    expect(app).toContain("function parseStudentExamResult");
    expect(app).toContain("function parseStudentTranscriptRequest");
    expect(app).toContain("isOneOf(status, studentAssignmentProgressStatuses)");
    expect(app).toContain("isOneOf(status, studentAttendanceStatuses)");
    expect(app).toContain("isOneOf(status, studentExamResultStatuses)");
    expect(app).toContain("isOneOf(status, studentTranscriptRequestStatuses)");
  });

  it("loads academic data and creates transcript requests through real student APIs", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('request("/student/assignments")');
    expect(app).toContain('request("/student/grades")');
    expect(app).toContain('request("/student/attendance")');
    expect(app).toContain('request("/student/exams")');
    expect(app).toContain('request("/student/exams/results")');
    expect(app).toContain('request("/student/transcript-requests")');
    expect(app).toContain('method: "POST"');
    expect(app).toContain("const transcriptRequest = parseStudentTranscriptRequest");
  });

  it("routes student academics to a native screen instead of generic endpoint cards", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('id: "student-academics"');
    expect(app).toContain("function StudentAcademicsWorkflow");
    expect(app).toContain('workflow.id === "student-academics"');
    expect(app).toContain("<StudentAcademicsWorkflow");
    expect(app).toContain("Real assignments, published grades, attendance");
    expect(app).toContain("Request transcript");
  });
});
