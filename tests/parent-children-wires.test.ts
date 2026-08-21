import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import {
  PARENT_CHILDREN_QUERY_KEY,
  type ParentChildrenListResponse,
} from "../apps/web/src/hooks/parent/useParentChildren";
import { parentChildrenListSchema } from "../backend/validations";

describe("parent children contract wires", () => {
  it("models the parent children list as a shared success envelope", () => {
    const response: ParentChildrenListResponse = {
      status: "success",
      data: [
        {
          id: "student-1",
          name: "Student One",
          email: "student@example.test",
          grade: "Grade 5",
          class_name: null,
          photo_url: null,
          card_number: null,
          academic_year: null,
          status: "active",
          date_of_birth: null,
          address: null,
          parent_name: null,
          parent_email: null,
          parent_phone: null,
          school_id: "school-1",
          created_at: "2026-01-01T00:00:00.000Z",
          updated_at: "2026-01-02T00:00:00.000Z",
        },
      ],
    };

    expect(response.data[0].school_id).toBe("school-1");
    expect(PARENT_CHILDREN_QUERY_KEY).toEqual(["parent-children"]);
  });

  it("rejects unsupported parent children request inputs", () => {
    expect(
      parentChildrenListSchema.safeParse({
        query: { student_id: "not-allowed" },
        body: undefined,
        params: {},
      }).success,
    ).toBe(false);
    expect(
      parentChildrenListSchema.safeParse({
        query: {},
        body: { unexpected: true },
        params: {},
      }).success,
    ).toBe(false);
    expect(
      parentChildrenListSchema.safeParse({
        query: {},
        body: undefined,
        params: {},
      }).success,
    ).toBe(true);
  });

  it("keeps route and hook wired to the shared contract", () => {
    const route = readFileSync("backend/routes/parent/children.ts", "utf8");
    const hook = readFileSync("apps/web/src/hooks/parent/useParentChildren.ts", "utf8");
    const contract = readFileSync("shared/parent-children.ts", "utf8");

    expect(contract).toContain("interface ParentChild");
    expect(route).toContain('restrictTo("parent")');
    expect(route).toContain("validate(parentChildrenListSchema)");
    expect(route).toContain("ParentChildrenListResponse");
    expect(hook).toContain("ParentChildrenListResponse");
    expect(hook).toContain("PARENT_CHILDREN_QUERY_KEY");
    expect(hook).not.toContain("status: string");
  });
});
