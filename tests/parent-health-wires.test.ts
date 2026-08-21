import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import {
  PARENT_HEALTH_QUERY_KEY,
  type ParentHealthListResponse,
  useParentHealth,
} from "../apps/web/src/hooks/parent";
import { parentHealthListSchema } from "../backend/validations";

describe("parent health contract wires", () => {
  it("models parent-visible child medical records as a shared success envelope", () => {
    const response: ParentHealthListResponse = {
      status: "success",
      data: [
        {
          id: "record-1",
          student_id: "student-1",
          student_name: "Student One",
          allergies: "Pollen",
          medications: null,
          conditions: null,
          immunizations_json: null,
          emergency_contact: "Family contact",
          insurance_provider: null,
          insurance_number: null,
          blood_type: "O+",
          last_clinic_visit: "2026-06-01",
          notes: null,
          school_id: "school-1",
          created_at: "2026-06-01T00:00:00.000Z",
          updated_at: "2026-06-07T06:00:00.000Z",
        },
      ],
    };

    expect(response.data[0].student_id).toBe("student-1");
    expect(PARENT_HEALTH_QUERY_KEY).toEqual(["parent-health"]);
    expect(typeof useParentHealth).toBe("function");
  });

  it("rejects unsupported parent health request inputs", () => {
    expect(
      parentHealthListSchema.safeParse({
        params: {},
        query: {},
        body: undefined,
      }).success,
    ).toBe(true);
    expect(
      parentHealthListSchema.safeParse({
        params: {},
        query: { student_id: "not-allowed" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      parentHealthListSchema.safeParse({
        params: {},
        query: {},
        body: { notes: "not-allowed" },
      }).success,
    ).toBe(false);
  });

  it("keeps route, hook, barrel, dashboard, and server wired to the shared contract", () => {
    const sharedContract = readFileSync("shared/parent-health.ts", "utf8");
    const route = readFileSync("backend/routes/parent/health.ts", "utf8");
    const hook = readFileSync("apps/web/src/hooks/parent/useParentHealth.ts", "utf8");
    const barrel = readFileSync("apps/web/src/hooks/parent/index.ts", "utf8");
    const dashboard = readFileSync("apps/web/src/pages/parent/Dashboard/index.tsx", "utf8");
    const server = readFileSync("backend/server.ts", "utf8");

    expect(sharedContract).toContain("interface ParentHealthRecord");
    expect(route).toContain('restrictTo("parent")');
    expect(route).toContain("validate(parentHealthListSchema)");
    expect(route).toContain("ParentHealthListResponse");
    expect(route).not.toContain("export interface ParentHealthRow");
    expect(hook).toContain("ParentHealthListResponse");
    expect(hook).toContain("PARENT_HEALTH_QUERY_KEY");
    expect(hook).not.toContain("status: string");
    expect(barrel).toContain('export * from "./useParentHealth";');
    expect(dashboard).toContain("useParentHealth");
    expect(server).toContain('app.use("/api/parent/health", parentHealthRouter)');
  });
});
