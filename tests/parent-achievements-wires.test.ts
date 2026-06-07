import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import { parentAchievementsListSchema } from "../backend/validations";
import {
  PARENT_ACHIEVEMENTS_QUERY_KEY,
  useParentAchievements,
  type ParentAchievementsResponse,
} from "../src/hooks/parent";

describe("parent achievements contract wires", () => {
  it("models linked-child certificates and badge awards as a shared success envelope", () => {
    const response: ParentAchievementsResponse = {
      status: "success",
      data: {
        certificates: [
          {
            id: "certificate-1",
            student_id: "student-1",
            student_name: "Student One",
            title: "Math Excellence",
            type: "achievement",
            issue_date: "2026-06-07",
            expiry_date: null,
            status: "active",
            school_id: "school-1",
            created_at: "2026-06-07T06:00:00.000Z",
          },
        ],
        badges: [
          {
            id: "badge-award-1",
            badge_id: "badge-1",
            student_id: "student-1",
            student_name: "Student One",
            badge_name: "Math Star",
            note: "Excellent practice work",
            school_id: "school-1",
            created_at: "2026-06-07T06:00:00.000Z",
          },
        ],
      },
    };

    expect(response.data.certificates[0].status).toBe("active");
    expect(response.data.badges[0].badge_name).toBe("Math Star");
    expect(PARENT_ACHIEVEMENTS_QUERY_KEY).toEqual(["parent-achievements"]);
    expect(typeof useParentAchievements).toBe("function");
  });

  it("rejects unsupported parent achievements request inputs", () => {
    expect(
      parentAchievementsListSchema.safeParse({
        params: {},
        query: {},
        body: undefined,
      }).success,
    ).toBe(true);
    expect(
      parentAchievementsListSchema.safeParse({
        params: {},
        query: { student_id: "not-allowed" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      parentAchievementsListSchema.safeParse({
        params: {},
        query: {},
        body: { type: "achievement" },
      }).success,
    ).toBe(false);
  });

  it("keeps route, hook, dashboard, and server wired to the shared contract", () => {
    const sharedContract = readFileSync("shared/parent-achievements.ts", "utf8");
    const route = readFileSync("backend/routes/parent/achievements.ts", "utf8");
    const hook = readFileSync(
      "src/hooks/parent/useParentAchievements.ts",
      "utf8",
    );
    const dashboard = readFileSync(
      "src/pages/parent/Dashboard/index.tsx",
      "utf8",
    );
    const server = readFileSync("backend/server.ts", "utf8");

    expect(sharedContract).toContain("interface ParentCertificate");
    expect(sharedContract).toContain("EMPTY_PARENT_ACHIEVEMENTS");
    expect(route).toContain("restrictTo(\"parent\")");
    expect(route).toContain("validate(parentAchievementsListSchema)");
    expect(route).toContain("ParentAchievementsResponse");
    expect(hook).toContain("ParentAchievementsResponse");
    expect(hook).toContain("PARENT_ACHIEVEMENTS_QUERY_KEY");
    expect(hook).not.toContain("status: string");
    expect(dashboard).toContain("useParentAchievements");
    expect(server).toContain(
      'app.use("/api/parent/achievements", parentAchievementsRouter)',
    );
  });
});
