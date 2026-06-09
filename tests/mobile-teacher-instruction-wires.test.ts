import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

describe("mobile teacher instruction workflow wiring", () => {
  it("uses shared teacher instruction contracts for the native workflow", () => {
    const app = read("mobile/App.tsx");
    const contracts = read("shared/teacher-instruction.ts");

    expect(app).toContain('from "../shared/teacher-instruction"');
    expect(app).toContain("TeacherInstructionSnapshot");
    expect(app).toContain("TeacherAssignmentRecord");
    expect(app).toContain("TeacherGradeRecord");
    expect(app).toContain("TeacherExamRecord");
    expect(app).toContain("TeacherExamResultRecord");
    expect(app).toContain("TeacherAttendanceRecord");
    expect(contracts).toContain("teacherAssignmentStatuses");
    expect(contracts).toContain("teacherGradePublishStatuses");
    expect(contracts).toContain("teacherExamResultPublishStatuses");
  });

  it("parses teacher instruction rows through strict status contracts", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain("function parseTeacherAssignment");
    expect(app).toContain("function parseTeacherGrade");
    expect(app).toContain("function parseTeacherExam");
    expect(app).toContain("function parseTeacherExamResult");
    expect(app).toContain("function parseTeacherAttendanceRecord");
    expect(app).toContain("isOneOf(status, teacherAssignmentStatuses)");
    expect(app).toContain("isOneOf(publishStatus, teacherGradePublishStatuses)");
    expect(app).toContain("isOneOf(status, teacherExamStatuses)");
    expect(app).toContain("isOneOf(status, teacherExamResultStatuses)");
    expect(app).toContain("isOneOf(publishStatus, teacherExamResultPublishStatuses)");
    expect(app).toContain("isOneOf(status, teacherAttendanceStatuses)");
  });

  it("loads instruction data and state transitions through real teacher APIs", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('request("/teacher/assignments")');
    expect(app).toContain('request("/teacher/grades")');
    expect(app).toContain('request("/teacher/exams")');
    expect(app).toContain('request("/teacher/attendance")');
    expect(app).toContain("`/teacher/exams/${exam.id}/results`");
    expect(app).toContain("`/teacher/assignments/${assignment.id}/${action}`");
    expect(app).toContain("`/teacher/grades/${grade.id}/${action}`");
    expect(app).toContain("`/teacher/exams/${result.exam_id}/results/${result.id}/${action}`");
    expect(app).toContain('method: "PUT"');
    expect(app).toContain('method: "PATCH"');
  });

  it("routes teacher instruction to a native screen with real publish actions", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('id: "teacher-instruction"');
    expect(app).toContain("function TeacherInstructionWorkflow");
    expect(app).toContain('workflow.id === "teacher-instruction"');
    expect(app).toContain("<TeacherInstructionWorkflow");
    expect(app).toContain("Publish assignment");
    expect(app).toContain("Finalize grade");
    expect(app).toContain("Publish result");
    expect(app).toContain("Withhold result");
  });
});
