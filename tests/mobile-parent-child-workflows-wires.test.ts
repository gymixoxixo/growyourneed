import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

describe("mobile parent child workflow wiring", () => {
  it("uses shared parent child workflow contracts in the native parent screen", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('from "../shared/parent-children"');
    expect(app).toContain('from "../shared/parent-grades"');
    expect(app).toContain('from "../shared/parent-assignments"');
    expect(app).toContain('from "../shared/parent-attendance"');
    expect(app).toContain('from "../shared/parent-transport"');
    expect(app).toContain('from "../shared/parent-forms"');
    expect(app).toContain('from "../shared/parent-health"');
    expect(app).toContain("ParentChildWorkflowSnapshot");
    expect(app).toContain("ParentPermissionFormRespondPayload");
  });

  it("keeps parent status constants in shared contracts", () => {
    const assignments = read("shared/parent-assignments.ts");
    const grades = read("shared/parent-grades.ts");

    expect(assignments).toContain("parentVisibleAssignmentStatuses");
    expect(grades).toContain("parentGradePublishStatuses");
  });

  it("parses child workflow rows through strict shared status contracts", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain("function parseParentChild");
    expect(app).toContain("function parseParentChildGrade");
    expect(app).toContain("function parseParentChildAssignment");
    expect(app).toContain("function parseParentAttendancePayload");
    expect(app).toContain("function parseParentStudentTransport");
    expect(app).toContain("function parseParentPermissionForm");
    expect(app).toContain("function parseParentPermissionFormResponse");
    expect(app).toContain("function parseParentHealthRecord");
    expect(app).toContain("isOneOf(publishStatus, parentGradePublishStatuses)");
    expect(app).toContain("isOneOf(status, parentVisibleAssignmentStatuses)");
    expect(app).toContain("isOneOf(status, studentAttendanceStatuses)");
    expect(app).toContain("isOneOf(assignmentStatus, studentTransportAssignmentStatuses)");
    expect(app).toContain("isOneOf(myResponse, parentPermissionResponseValues)");
  });

  it("loads child data and responds to forms through real parent APIs", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('request("/parent/children")');
    expect(app).toContain('request("/parent/grades")');
    expect(app).toContain('request("/parent/assignments")');
    expect(app).toContain('request("/parent/attendance")');
    expect(app).toContain('request("/parent/transport")');
    expect(app).toContain('request("/parent/transport/all-routes")');
    expect(app).toContain('request("/parent/forms")');
    expect(app).toContain('request("/parent/forms/responses")');
    expect(app).toContain('request("/parent/health")');
    expect(app).toContain('request("/parent/forms/respond"');
    expect(app).toContain("const body: ParentPermissionFormRespondPayload");
    expect(app).toContain('method: "POST"');
  });

  it("routes parent child workflows to a native screen instead of generic cards", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('id: "parent-child-workflows"');
    expect(app).toContain("function ParentChildWorkflows");
    expect(app).toContain('workflow.id === "parent-child-workflows"');
    expect(app).toContain("<ParentChildWorkflows");
    expect(app).toContain("Approve");
    expect(app).toContain("Decline");
    expect(app).toContain("No child records are linked to this guardian account.");
  });
});
