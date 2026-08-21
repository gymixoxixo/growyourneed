import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import {
  PARENT_BEHAVIOR_QUERY_KEY,
  type ParentBehaviorListResponse,
  useParentBehavior,
} from "../apps/web/src/hooks/parent";
import { parentBehaviorListSchema } from "../backend/validations";

describe("parent behavior contract wires", () => {
  it("models linked-child behavior records with a shared summary envelope", () => {
    const response: ParentBehaviorListResponse = {
      status: "success",
      data: [
        {
          id: "behavior-1",
          student_id: "student-1",
          student_name: "Student One",
          incident_type: "minor",
          category: "positive",
          title: "Kindness Award",
          description: "Helped a classmate.",
          action_taken: null,
          reported_by: "teacher-1",
          reported_by_name: "Teacher One",
          date: "2026-06-07",
          parent_notified: 1,
          status: "open",
          school_id: "school-1",
          created_at: "2026-06-07T06:00:00.000Z",
          updated_at: "2026-06-07T06:00:00.000Z",
        },
      ],
      summary: {
        total: 1,
        recent_concerns: 0,
        positive_items: 1,
        open_items: 1,
      },
    };

    expect(response.data[0].category).toBe("positive");
    expect(response.summary.open_items).toBe(1);
    expect(PARENT_BEHAVIOR_QUERY_KEY).toEqual(["parent-behavior"]);
    expect(typeof useParentBehavior).toBe("function");
  });

  it("rejects unsupported parent behavior request inputs", () => {
    expect(
      parentBehaviorListSchema.safeParse({
        params: {},
        query: {},
        body: undefined,
      }).success,
    ).toBe(true);
    expect(
      parentBehaviorListSchema.safeParse({
        params: {},
        query: { student_id: "not-allowed" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      parentBehaviorListSchema.safeParse({
        params: {},
        query: {},
        body: { status: "open" },
      }).success,
    ).toBe(false);
  });

  it("keeps route, hook, export barrel, and server wired to the shared contract", () => {
    const sharedContract = readFileSync("shared/parent-behavior.ts", "utf8");
    const route = readFileSync("backend/routes/parent/behavior.ts", "utf8");
    const hook = readFileSync("apps/web/src/hooks/parent/useParentBehavior.ts", "utf8");
    const barrel = readFileSync("apps/web/src/hooks/parent/index.ts", "utf8");
    const server = readFileSync("backend/server.ts", "utf8");

    expect(sharedContract).toContain("interface ParentBehaviorRecord");
    expect(sharedContract).toContain("EMPTY_PARENT_BEHAVIOR_SUMMARY");
    expect(route).toContain('restrictTo("parent")');
    expect(route).toContain("validate(parentBehaviorListSchema)");
    expect(route).toContain("ParentBehaviorListResponse");
    expect(route).toContain("summarizeParentBehavior");
    expect(hook).toContain("ParentBehaviorListResponse");
    expect(hook).toContain("PARENT_BEHAVIOR_QUERY_KEY");
    expect(hook).not.toContain("status: string");
    expect(barrel).toContain("useParentBehavior");
    expect(server).toContain('app.use("/api/parent/behavior", parentBehaviorRouter)');
  });
});
