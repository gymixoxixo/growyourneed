import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import {
  PARENT_EVENTS_QUERY_KEY,
  type ParentEventListResponse,
  useParentEvents,
} from "../apps/web/src/hooks/parent";
import { parentEventsListSchema } from "../backend/validations";

describe("parent events contract wires", () => {
  it("models parent-visible events as a shared success envelope", () => {
    const response: ParentEventListResponse = {
      status: "success",
      data: [
        {
          id: "event-1",
          title: "Family Math Night",
          description: "Evening event for families.",
          event_type: "academic",
          start_date: "2026-06-10",
          end_date: null,
          start_time: "18:00",
          end_time: "19:00",
          location: "Auditorium",
          organizer_id: "admin-1",
          target_audience: "parents",
          is_holiday: 0,
          color: "#4F46E5",
          school_id: "school-1",
          created_at: "2026-06-07T06:00:00.000Z",
          updated_at: "2026-06-07T06:00:00.000Z",
        },
      ],
    };

    expect(response.data[0].event_type).toBe("academic");
    expect(response.data[0].target_audience).toBe("parents");
    expect(PARENT_EVENTS_QUERY_KEY).toEqual(["parent-events"]);
    expect(typeof useParentEvents).toBe("function");
  });

  it("rejects unsupported parent event request inputs", () => {
    expect(
      parentEventsListSchema.safeParse({
        params: {},
        query: {},
        body: undefined,
      }).success,
    ).toBe(true);
    expect(
      parentEventsListSchema.safeParse({
        params: {},
        query: { month: "6" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      parentEventsListSchema.safeParse({
        params: {},
        query: {},
        body: { event_type: "academic" },
      }).success,
    ).toBe(false);
  });

  it("keeps route, hook, dashboard, and server wired to the shared contract", () => {
    const sharedContract = readFileSync("shared/parent-events.ts", "utf8");
    const route = readFileSync("backend/routes/parent/events.ts", "utf8");
    const hook = readFileSync("apps/web/src/hooks/parent/useParentEvents.ts", "utf8");
    const dashboard = readFileSync("apps/web/src/pages/parent/Dashboard/index.tsx", "utf8");
    const server = readFileSync("backend/server.ts", "utf8");

    expect(sharedContract).toContain("interface ParentEvent");
    expect(route).toContain('restrictTo("parent")');
    expect(route).toContain("validate(parentEventsListSchema)");
    expect(route).toContain("ParentEventListResponse");
    expect(hook).toContain("ParentEventListResponse");
    expect(hook).toContain("PARENT_EVENTS_QUERY_KEY");
    expect(hook).not.toContain("status: string");
    expect(dashboard).toContain("useParentEvents");
    expect(server).toContain('app.use("/api/parent/events", parentEventsRouter)');
  });
});
