import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import {
  PARENT_ALL_TRANSPORT_ROUTES_QUERY_KEY,
  PARENT_TRANSPORT_QUERY_KEY,
  type ParentTransportListResponse,
  type ParentTransportRoutesResponse,
  useAllTransportRoutes,
  useParentTransport,
} from "../apps/web/src/hooks/parent";
import { parentTransportListSchema, parentTransportRoutesListSchema } from "../backend/validations";

describe("parent transport contract wires", () => {
  it("models parent child transport and active routes as shared success envelopes", () => {
    const transportResponse: ParentTransportListResponse = {
      status: "success",
      data: [
        {
          student_id: "student-1",
          student_name: "Student One",
          assignment_id: null,
          transport_id: null,
          route_name: null,
          vehicle_number: null,
          driver_name: null,
          driver_phone: null,
          stops: null,
          pickup_stop: null,
          dropoff_stop: null,
          pickup_time: null,
          dropoff_time: null,
          assignment_status: null,
          current_latitude: null,
          current_longitude: null,
          location_accuracy_meters: null,
          location_source: null,
          location_updated_at: null,
          status: null,
        },
      ],
    };
    const routesResponse: ParentTransportRoutesResponse = {
      status: "success",
      data: [
        {
          id: "route-1",
          route_name: "North Route",
          vehicle_number: "BUS-1",
          driver_name: "Driver One",
          driver_phone: "+15551234567",
          capacity: 42,
          stops: "Campus",
          current_latitude: 34.0209,
          current_longitude: -6.8416,
          location_accuracy_meters: 8,
          location_source: "fleet-gps",
          location_updated_at: "2026-06-07T06:00:00.000Z",
          status: "active",
          school_id: "school-1",
          created_at: "2026-06-01T00:00:00.000Z",
          updated_at: "2026-06-07T06:00:00.000Z",
        },
      ],
    };

    expect(transportResponse.data[0].student_id).toBe("student-1");
    expect(routesResponse.data[0].status).toBe("active");
    expect(PARENT_TRANSPORT_QUERY_KEY).toEqual(["parent-transport"]);
    expect(PARENT_ALL_TRANSPORT_ROUTES_QUERY_KEY).toEqual(["transport-all-routes"]);
    expect(typeof useParentTransport).toBe("function");
    expect(typeof useAllTransportRoutes).toBe("function");
  });

  it("rejects unsupported parent transport request inputs", () => {
    const emptyRequest = {
      params: {},
      query: {},
      body: undefined,
    };

    expect(parentTransportListSchema.safeParse(emptyRequest).success).toBe(true);
    expect(
      parentTransportListSchema.safeParse({
        params: {},
        query: { student_id: "not-allowed" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      parentTransportRoutesListSchema.safeParse({
        params: {},
        query: {},
        body: { route_id: "not-allowed" },
      }).success,
    ).toBe(false);
  });

  it("keeps route, hook, barrel, shell, and server wired to the shared contract", () => {
    const sharedContract = readFileSync("shared/parent-transport.ts", "utf8");
    const route = readFileSync("backend/routes/parent/transport.ts", "utf8");
    const hook = readFileSync("apps/web/src/hooks/parent/useParentTransport.ts", "utf8");
    const barrel = readFileSync("apps/web/src/hooks/parent/index.ts", "utf8");
    const parentApp = readFileSync("apps/web/src/pages/parent/ParentApp.tsx", "utf8");
    const server = readFileSync("backend/server.ts", "utf8");

    expect(sharedContract).toContain("interface ParentStudentTransport");
    expect(sharedContract).toContain("interface ParentTransportRoute");
    expect(route).toContain('restrictTo("parent")');
    expect(route).toContain("validate(parentTransportListSchema)");
    expect(route).toContain("validate(parentTransportRoutesListSchema)");
    expect(route).toContain("ParentTransportListResponse");
    expect(route).toContain("ParentTransportRoutesResponse");
    expect(hook).toContain("ParentTransportListResponse");
    expect(hook).toContain("ParentTransportRoutesResponse");
    expect(hook).toContain("PARENT_TRANSPORT_QUERY_KEY");
    expect(hook).toContain("/parent/transport/all-routes");
    expect(barrel).toContain('export * from "./useParentTransport";');
    expect(parentApp).toContain('path="/p/transport/*"');
    expect(parentApp).toContain("<ParentTransport");
    expect(server).toContain('app.use("/api/parent/transport", parentTransportRouter)');
  });
});
