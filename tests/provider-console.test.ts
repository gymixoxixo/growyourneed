import request from "supertest";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { v4 as uuidv4 } from "uuid";
import db from "../backend/db";
import providerRouter from "../backend/routes/provider";
import providerAnalyticsRouter from "../backend/routes/provider/analytics";
import providerBillingRouter from "../backend/routes/provider/billing";
import providerBroadcastsRouter from "../backend/routes/provider/broadcasts";
import providerClientsRouter from "../backend/routes/provider/clients";
import providerComplianceRouter from "../backend/routes/provider/compliance";
import providerGrowthRouter from "../backend/routes/provider/growth";
import providerIndividualsRouter from "../backend/routes/provider/individuals";
import providerMarketplaceRouter from "../backend/routes/provider/marketplace";
import providerSchoolsRouter from "../backend/routes/provider/schools";
import providerSettingsRouter from "../backend/routes/provider/settings";
import providerSupportRouter from "../backend/routes/provider/support";
import healthRouter from "../backend/routes/health";
import searchRouter from "../backend/routes/search";
import {
  buildApp,
  cleanupSchoolWorkspace,
  cleanupUser,
  createTestUser,
} from "./helpers";
import type {
  ProviderBillingTimelineEvent,
  ProviderComplianceReport,
} from "../shared/provider";

let app: ReturnType<typeof buildApp>;
const createdWorkspaceIds = new Set<string>();
const createdUserIds = new Set<string>();
const operationalFixtureSchoolIds = new Set<string>();
const providerSecurityFixtureUserIds = new Set<string>();

const authHeader = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

interface ProviderSearchResult {
  id: string;
  type: "school" | "individual" | "user";
  name: string;
  email: string | null;
  path: string;
}

const trackUser = <User extends { id: string }>(user: User): User => {
  createdUserIds.add(user.id);
  return user;
};

const createProviderUser = (label: string) =>
  trackUser(
    createTestUser({
      role: "provider",
      school_id: null,
      is_super_admin: 1,
      email: `provider-${label}-${uuidv4()}@example.com`,
      name: "Provider Operator",
    }),
  );

const trackWorkspace = (workspaceId: string) => {
  createdWorkspaceIds.add(workspaceId);
  return workspaceId;
};

const cleanupOperationalFixtures = (schoolId: string) => {
  db.prepare("DELETE FROM student_transport_assignments WHERE school_id = ?").run(
    schoolId,
  );
  db.prepare("DELETE FROM transportation WHERE school_id = ?").run(schoolId);
  db.prepare("DELETE FROM medical_records WHERE school_id = ?").run(schoolId);
  db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
};

const cleanupProviderSecurityFixtures = (userId: string) => {
  db.prepare("DELETE FROM session_registry WHERE user_id = ?").run(userId);
  db.prepare(
    `DELETE FROM audit_logs
     WHERE user_id = ?
       AND action IN ('LOGIN', 'LOGIN_FAILED')
       AND school_id = 'platform'`,
  ).run(userId);
};

const cleanupTrackedUser = (userId: string) => {
  db.prepare("DELETE FROM session_registry WHERE user_id = ?").run(userId);
  db.prepare("DELETE FROM audit_logs WHERE user_id = ?").run(userId);
  db.prepare("DELETE FROM analytics_events WHERE user_id = ?").run(userId);
  db.prepare(
    "UPDATE support_tickets SET assigned_provider_id = NULL WHERE assigned_provider_id = ?",
  ).run(userId);
  cleanupUser(userId);
};

describe("Provider console", () => {
  beforeAll(() => {
    app = buildApp(
      { path: "/api/provider/schools", router: providerSchoolsRouter },
      { path: "/api/provider/clients", router: providerClientsRouter },
      { path: "/api/provider/billing", router: providerBillingRouter },
      { path: "/api/provider/analytics", router: providerAnalyticsRouter },
      { path: "/api/provider/broadcasts", router: providerBroadcastsRouter },
      { path: "/api/provider/support", router: providerSupportRouter },
      { path: "/api/provider/individuals", router: providerIndividualsRouter },
      { path: "/api/provider/growth", router: providerGrowthRouter },
      { path: "/api/provider/compliance", router: providerComplianceRouter },
      { path: "/api/provider/marketplace", router: providerMarketplaceRouter },
      { path: "/api/provider/settings", router: providerSettingsRouter },
      { path: "/api/provider", router: providerRouter },
      { path: "/api/health", router: healthRouter },
      { path: "/api/search", router: searchRouter },
    );
  });

  afterEach(() => {
    for (const userId of providerSecurityFixtureUserIds) {
      cleanupProviderSecurityFixtures(userId);
    }
    providerSecurityFixtureUserIds.clear();
    for (const schoolId of operationalFixtureSchoolIds) {
      cleanupOperationalFixtures(schoolId);
    }
    operationalFixtureSchoolIds.clear();
    for (const workspaceId of createdWorkspaceIds) {
      cleanupSchoolWorkspace(workspaceId);
    }
    createdWorkspaceIds.clear();
    db.prepare("DELETE FROM provider_profiles").run();
    db.prepare("DELETE FROM provider_broadcasts").run();
    db.prepare("DELETE FROM provider_module_catalog").run();
    db.prepare("DELETE FROM platform_settings").run();
    for (const userId of createdUserIds) {
      cleanupTrackedUser(userId);
    }
    createdUserIds.clear();
  });

  it("rejects regular provider users from the owner console", async () => {
    const provider = trackUser(
      createTestUser({
        role: "provider",
        school_id: null,
        is_super_admin: 0,
        email: `provider-regular-${uuidv4()}@example.com`,
        name: "Provider Operator",
      }),
    );

    const overviewRes = await request(app)
      .get("/api/provider/command-center")
      .set(authHeader(provider.token));
    expect(overviewRes.status).toBe(403);
    expect(overviewRes.body.status).toBe("fail");

    const schoolsRes = await request(app)
      .get("/api/provider/schools")
      .set(authHeader(provider.token));
    expect(schoolsRes.status).toBe(403);
    expect(schoolsRes.body.status).toBe("fail");
  });

  it("returns provider global search results with concrete owner routes", async () => {
    const provider = createProviderUser("search");
    const schoolName = `Search Route School ${uuidv4()}`;
    const schoolRes = await request(app)
      .post("/api/provider/schools")
      .set(authHeader(provider.token))
      .send({
        name: schoolName,
        email: `search-school-${uuidv4()}@example.com`,
        admin_name: "Search School Admin",
        admin_email: `search-admin-${uuidv4()}@example.com`,
        plan: "starter",
      });
    expect(schoolRes.status).toBe(201);
    const school = schoolRes.body.data as { id: string };
    trackWorkspace(school.id);

    const individualBillingEmail = `search-individual-billing-${uuidv4()}@example.com`;
    const individualRes = await request(app)
      .post("/api/provider/individuals")
      .set(authHeader(provider.token))
      .send({
        name: "Search Route Individual",
        email: `search-individual-${uuidv4()}@example.com`,
        billing_email: individualBillingEmail,
        onboarding_mode: "temp_password",
      });
    expect(individualRes.status).toBe(201);
    const individual = individualRes.body.data as { id: string };
    trackWorkspace(individual.id);

    const schoolSearchRes = await request(app)
      .get("/api/search")
      .set(authHeader(provider.token))
      .query({ q: schoolName });
    expect(schoolSearchRes.status).toBe(200);
    const schoolSearchResults = schoolSearchRes.body.data as ProviderSearchResult[];
    expect(schoolSearchResults).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: school.id,
          type: "school",
          path: "/pv/schools/all",
        }),
      ]),
    );

    const individualSearchRes = await request(app)
      .get("/api/search")
      .set(authHeader(provider.token))
      .query({ q: individualBillingEmail });
    expect(individualSearchRes.status).toBe(200);
    const individualSearchResults = individualSearchRes.body
      .data as ProviderSearchResult[];
    expect(individualSearchResults).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: individual.id,
          type: "individual",
          path: "/pv/clients/individuals",
        }),
      ]),
    );

    const userSearchRes = await request(app)
      .get("/api/search")
      .set(authHeader(provider.token))
      .query({ q: provider.email });
    expect(userSearchRes.status).toBe(200);
    const userSearchResults = userSearchRes.body.data as ProviderSearchResult[];
    expect(userSearchResults).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: provider.id,
          type: "user",
          path: "/pv/clients/directory",
        }),
      ]),
    );
  });

  it("creates schools and manages provider-side lifecycle, plan, and billing timelines", async () => {
    const provider = createProviderUser("schools");
    const createRes = await request(app)
      .post("/api/provider/schools")
      .set(authHeader(provider.token))
      .send({
        name: `Northwind Academy ${Date.now()}`,
        email: `billing-schools-${uuidv4()}@example.com`,
        admin_name: "Northwind Admin",
        admin_email: `admin-schools-${uuidv4()}@example.com`,
        plan: "starter",
        timezone: "UTC",
        country: "US",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.status).toBe("success");

    const school = createRes.body.data as {
      id: string;
      plan: string;
      status: string;
      trial_ends_at: string;
      temporary_admin_password: string;
    };
    trackWorkspace(school.id);

    expect(school.plan).toBe("starter");
    expect(school.status).toBe("trial");
    expect(school.temporary_admin_password).toEqual(expect.any(String));

    operationalFixtureSchoolIds.add(school.id);

    const schoolCreateAnalytics = db
      .prepare(
        `SELECT id
         FROM analytics_events
         WHERE event_name = 'school.created'
           AND entity_id = ?
           AND school_id = ?
           AND user_id = ?`,
      )
      .get(school.id, school.id, provider.id) as { id: string } | undefined;
    expect(schoolCreateAnalytics?.id).toEqual(expect.any(String));

    const schoolProfileRes = await request(app)
      .patch(`/api/provider/schools/${school.id}`)
      .set(authHeader(provider.token))
      .send({
        phone: "555-0111",
        address: "1 Provider Way",
        country: "CA",
      });
    expect(schoolProfileRes.status).toBe(200);
    expect(schoolProfileRes.body.data.phone).toBe("555-0111");
    expect(schoolProfileRes.body.data.address).toBe("1 Provider Way");
    expect(schoolProfileRes.body.data.country).toBe("CA");

    const schoolProfileAudit = db
      .prepare(
        `SELECT id
         FROM audit_logs
         WHERE action = 'PROVIDER_SCHOOL_PROFILE_UPDATED'
           AND entity_id = ?
           AND school_id = ?
           AND user_id = ?`,
      )
      .get(school.id, school.id, provider.id) as { id: string } | undefined;
    expect(schoolProfileAudit?.id).toEqual(expect.any(String));
    const schoolProfileAnalytics = db
      .prepare(
        `SELECT id
         FROM analytics_events
         WHERE event_name = 'school.profile_updated'
           AND entity_id = ?
           AND school_id = ?
           AND user_id = ?`,
      )
      .get(school.id, school.id, provider.id) as { id: string } | undefined;
    expect(schoolProfileAnalytics?.id).toEqual(expect.any(String));

    const studentId = uuidv4();
    const routeId = uuidv4();
    const offlineRouteId = uuidv4();
    const assignmentId = uuidv4();
    const clinicDate = new Date().toISOString().slice(0, 10);

    db.prepare(
      `INSERT INTO students (
         id, name, email, grade, status, parent_name, parent_email, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      studentId,
      "Provider Visible Student",
      `provider-visible-${uuidv4()}@example.com`,
      "Grade 7",
      "active",
      "Provider Visible Parent",
      `parent-visible-${uuidv4()}@example.com`,
      school.id,
    );
    db.prepare(
      `INSERT INTO medical_records (
         id, student_id, allergies, medications, conditions, immunizations_json,
         emergency_contact, blood_type, last_clinic_visit, notes, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      studentId,
      "Dust",
      null,
      null,
      "[]",
      "555-0100",
      "O+",
      clinicDate,
      "Provider aggregate fixture",
      school.id,
    );
    db.prepare(
      `INSERT INTO transportation (
         id, route_name, driver_name, driver_phone, vehicle_number, capacity,
         stops, current_latitude, current_longitude, location_accuracy_meters,
         location_source, location_updated_at, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      routeId,
      "Provider Route",
      "Provider Driver",
      "555-0199",
      "BUS-PV",
      30,
      "[]",
      34.0209,
      -6.8416,
      8,
      "provider-gps",
      new Date().toISOString(),
      "active",
      school.id,
    );
    db.prepare(
      `INSERT INTO transportation (
         id, route_name, driver_name, driver_phone, vehicle_number, capacity,
         stops, current_latitude, current_longitude, location_accuracy_meters,
         location_source, location_updated_at, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      offlineRouteId,
      "Provider Standby Route",
      "Standby Driver",
      "555-0188",
      "BUS-PV-2",
      24,
      "[]",
      null,
      null,
      null,
      null,
      null,
      "active",
      school.id,
    );
    db.prepare(
      `INSERT INTO student_transport_assignments (
         id, student_id, transport_id, pickup_stop, dropoff_stop,
         pickup_time, dropoff_time, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      assignmentId,
      studentId,
      routeId,
      "North Gate",
      "Campus",
      "07:10",
      "15:40",
      "active",
      school.id,
    );

    const detailRes = await request(app)
      .get(`/api/provider/schools/${school.id}`)
      .set(authHeader(provider.token));
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.id).toBe(school.id);
    expect(detailRes.body.data.usage).toEqual(
      expect.objectContaining({
        medical_record_count: 1,
        recent_clinic_visit_count: 1,
        transport_route_count: 2,
        transport_assignment_count: 1,
        live_transport_route_count: 1,
      }),
    );
    expect(detailRes.body.data.operations.recent_clinic_visits).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          student_id: studentId,
          student_name: "Provider Visible Student",
          allergies: "Dust",
          last_clinic_visit: clinicDate,
        }),
      ]),
    );
    expect(detailRes.body.data.operations.transport_routes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: routeId,
          route_name: "Provider Route",
          current_latitude: 34.0209,
          current_longitude: -6.8416,
          assigned_student_count: 1,
          active_assignment_count: 1,
        }),
        expect.objectContaining({
          id: offlineRouteId,
          route_name: "Provider Standby Route",
          current_latitude: null,
          current_longitude: null,
          assigned_student_count: 0,
          active_assignment_count: 0,
        }),
      ]),
    );
    expect(detailRes.body.data.operations.live_transport_routes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: routeId,
          route_name: "Provider Route",
          current_latitude: 34.0209,
          current_longitude: -6.8416,
          assigned_student_count: 1,
          active_assignment_count: 1,
        }),
      ]),
    );

    const commandCenterBeforeLocationRes = await request(app)
      .get("/api/provider/command-center")
      .set(authHeader(provider.token));
    expect(commandCenterBeforeLocationRes.status).toBe(200);
    expect(commandCenterBeforeLocationRes.body.data.operations).toEqual(
      expect.objectContaining({
        medical_records: expect.any(Number),
        clinic_visit_records: expect.any(Number),
        recent_clinic_visits: expect.any(Number),
        active_transport_routes: expect.any(Number),
        live_transport_routes: expect.any(Number),
        transport_live_coverage_rate: expect.any(Number),
      }),
    );
    expect(
      commandCenterBeforeLocationRes.body.data.operations.medical_records,
    ).toBeGreaterThanOrEqual(1);
    expect(
      commandCenterBeforeLocationRes.body.data.operations.clinic_visit_records,
    ).toBeGreaterThanOrEqual(1);
    expect(
      commandCenterBeforeLocationRes.body.data.operations.active_transport_routes,
    ).toBeGreaterThanOrEqual(2);
    expect(
      commandCenterBeforeLocationRes.body.data.operations.live_transport_routes,
    ).toBeGreaterThanOrEqual(1);
    expect(
      commandCenterBeforeLocationRes.body.data.action_items.some(
        (item: { key: string }) => item.key === "transport_gps_gap",
      ),
    ).toBe(true);

    const locationUpdateRes = await request(app)
      .put(
        `/api/provider/schools/${school.id}/transport/${offlineRouteId}/location`,
      )
      .set(authHeader(provider.token))
      .send({
        current_latitude: 33.57311,
        current_longitude: -7.58984,
        location_accuracy_meters: 5.5,
        location_source: "provider-telematics",
        location_updated_at: new Date().toISOString(),
      });
    expect(locationUpdateRes.status).toBe(200);
    expect(locationUpdateRes.body.data).toEqual(
      expect.objectContaining({
        id: offlineRouteId,
        route_name: "Provider Standby Route",
        current_latitude: 33.57311,
        current_longitude: -7.58984,
        location_accuracy_meters: 5.5,
        location_source: "provider-telematics",
        assigned_student_count: 0,
      }),
    );

    const detailAfterLocationRes = await request(app)
      .get(`/api/provider/schools/${school.id}`)
      .set(authHeader(provider.token));
    expect(detailAfterLocationRes.status).toBe(200);
    expect(detailAfterLocationRes.body.data.usage.live_transport_route_count).toBe(
      2,
    );
    expect(
      detailAfterLocationRes.body.data.operations.live_transport_routes,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: offlineRouteId,
          current_latitude: 33.57311,
          current_longitude: -7.58984,
          location_source: "provider-telematics",
        }),
      ]),
    );
    const transportLocationAnalytics = db
      .prepare(
        `SELECT id
         FROM analytics_events
         WHERE event_name = 'school.transport_location_updated'
           AND entity_id = ?
           AND school_id = ?
           AND user_id = ?`,
      )
      .get(offlineRouteId, school.id, provider.id) as
      | { id: string }
      | undefined;
    expect(transportLocationAnalytics?.id).toEqual(expect.any(String));

    const invalidLocationRes = await request(app)
      .put(`/api/provider/schools/${school.id}/transport/${routeId}/location`)
      .set(authHeader(provider.token))
      .send({
        current_latitude: 120,
        current_longitude: -7.58984,
      });
    expect(invalidLocationRes.status).toBe(400);

    const missingRouteLocationRes = await request(app)
      .put(`/api/provider/schools/${school.id}/transport/${uuidv4()}/location`)
      .set(authHeader(provider.token))
      .send({
        current_latitude: 33.57311,
        current_longitude: -7.58984,
      });
    expect(missingRouteLocationRes.status).toBe(404);

    const usageRes = await request(app)
      .get(`/api/provider/schools/${school.id}/usage`)
      .set(authHeader(provider.token));
    expect(usageRes.status).toBe(200);
    expect(usageRes.body.data.max_students).toBe(500);
    expect(usageRes.body.data.max_teachers).toBe(50);
    expect(usageRes.body.data).toEqual(
      expect.objectContaining({
        medical_record_count: 1,
        recent_clinic_visit_count: 1,
        transport_route_count: 2,
        transport_assignment_count: 1,
        live_transport_route_count: 2,
      }),
    );

    const planRes = await request(app)
      .post(`/api/provider/schools/${school.id}/plan`)
      .set(authHeader(provider.token))
      .send({ plan: "enterprise", notes: "Upgrade for district launch" });
    expect(planRes.status).toBe(200);
    expect(planRes.body.data.plan).toBe("enterprise");
    expect(planRes.body.data.max_students).toBe(10000);
    expect(planRes.body.data.max_teachers).toBe(500);

    const trialEndsAt = new Date(
      Date.now() + 21 * 24 * 60 * 60 * 1000,
    ).toISOString();
    const trialRes = await request(app)
      .post(`/api/provider/schools/${school.id}/trial`)
      .set(authHeader(provider.token))
      .send({
        trial_ends_at: trialEndsAt,
        notes: "Extended during provider onboarding",
      });
    expect(trialRes.status).toBe(200);
    expect(String(trialRes.body.data.trial_ends_at)).toContain(
      trialEndsAt.slice(0, 10),
    );

    const suspendRes = await request(app)
      .post(`/api/provider/schools/${school.id}/suspend`)
      .set(authHeader(provider.token))
      .send({ notes: "Manual suspension for review" });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.status).toBe("suspended");
    expect(suspendRes.body.data.is_active).toBe(0);

    const activateRes = await request(app)
      .post(`/api/provider/schools/${school.id}/activate`)
      .set(authHeader(provider.token))
      .send({ notes: "Reactivated after review" });
    expect(activateRes.status).toBe(200);
    expect(activateRes.body.data.status).toBe("active");
    expect(activateRes.body.data.is_active).toBe(1);

    const schoolOperationAuditRows = db
      .prepare(
        `SELECT action, school_id
         FROM audit_logs
         WHERE entity_id = ?
           AND school_id = ?
           AND action IN (
             'PROVIDER_SCHOOL_PLAN_CHANGED',
             'PROVIDER_SCHOOL_TRIAL_EXTENDED',
             'PROVIDER_SCHOOL_LIFECYCLE_UPDATED'
           )`,
      )
      .all(school.id, school.id) as Array<{
      action: string;
      school_id: string | null;
    }>;
    const schoolOperationAuditActions = schoolOperationAuditRows.map(
      (row) => row.action,
    );
    expect(schoolOperationAuditActions).toEqual(
      expect.arrayContaining([
        "PROVIDER_SCHOOL_PLAN_CHANGED",
        "PROVIDER_SCHOOL_TRIAL_EXTENDED",
        "PROVIDER_SCHOOL_LIFECYCLE_UPDATED",
      ]),
    );
    expect(
      schoolOperationAuditActions.filter(
        (action) => action === "PROVIDER_SCHOOL_LIFECYCLE_UPDATED",
      ),
    ).toHaveLength(2);
    expect(
      schoolOperationAuditRows.every((row) => row.school_id === school.id),
    ).toBe(true);

    const schoolOperationAnalyticsRows = db
      .prepare(
        `SELECT event_name, school_id, entity_id
         FROM analytics_events
         WHERE entity_id = ?
           AND school_id = ?
           AND event_name IN (
             'school.plan_changed',
             'school.trial_extended',
             'school.lifecycle_updated'
           )`,
      )
      .all(school.id, school.id) as Array<{
      event_name: string;
      school_id: string | null;
      entity_id: string | null;
    }>;
    const schoolOperationAnalyticsNames = schoolOperationAnalyticsRows.map(
      (row) => row.event_name,
    );
    expect(schoolOperationAnalyticsNames).toEqual(
      expect.arrayContaining([
        "school.plan_changed",
        "school.trial_extended",
        "school.lifecycle_updated",
      ]),
    );
    expect(
      schoolOperationAnalyticsNames.filter(
        (eventName) => eventName === "school.lifecycle_updated",
      ),
    ).toHaveLength(2);
    expect(
      schoolOperationAnalyticsRows.every(
        (row) => row.school_id === school.id && row.entity_id === school.id,
      ),
    ).toBe(true);

    const paymentEventRes = await request(app)
      .post(`/api/provider/schools/${school.id}/billing-events`)
      .set(authHeader(provider.token))
      .send({
        event_type: "payment",
        amount: 149.5,
        currency: "USD",
        old_value: "open",
        new_value: "paid",
        notes: "Provider owner recorded a manual payment",
      });
    expect(paymentEventRes.status).toBe(201);
    expect(paymentEventRes.body.data.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          event_type: "payment",
          amount: 149.5,
          currency: "USD",
          old_value: "open",
          new_value: "paid",
          notes: "Provider owner recorded a manual payment",
        }),
      ]),
    );
    const schoolBillingAudit = db
      .prepare(
        `SELECT id
         FROM audit_logs
         WHERE action = 'PROVIDER_BILLING_EVENT_RECORDED'
           AND entity_id = ?
           AND school_id = ?`,
      )
      .get(school.id, school.id) as { id: string } | undefined;
    expect(schoolBillingAudit?.id).toEqual(expect.any(String));
    const schoolBillingAnalytics = db
      .prepare(
        `SELECT id
         FROM analytics_events
         WHERE event_name = 'billing.event_recorded'
           AND entity_id = ?
           AND school_id = ?`,
      )
      .get(school.id, school.id) as { id: string } | undefined;
    expect(schoolBillingAnalytics?.id).toEqual(expect.any(String));

    const billingRes = await request(app)
      .get(`/api/provider/schools/${school.id}/billing`)
      .set(authHeader(provider.token));
    expect(billingRes.status).toBe(200);
    const billingEvents = billingRes.body.data
      .events as ProviderBillingTimelineEvent[];
    expect(
      billingEvents.map((event) => event.event_type),
    ).toEqual(
      expect.arrayContaining([
        "payment",
        "note",
        "plan_change",
        "trial_extension",
        "suspension",
        "reactivation",
      ]),
    );
    expect(billingEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          event_type: "payment",
          amount: 149.5,
          currency: "USD",
          old_value: "open",
          new_value: "paid",
        }),
      ]),
    );
  });

  it("creates direct individuals in invite and temp-password modes and manages their lifecycle", async () => {
    const provider = createProviderUser("individuals");

    const inviteRes = await request(app)
      .post("/api/provider/individuals")
      .set(authHeader(provider.token))
      .send({
        name: "Invite Flow Customer",
        email: `invite-${uuidv4()}@example.com`,
        billing_email: `invite-billing-${uuidv4()}@example.com`,
        plan: "professional",
        onboarding_mode: "invite",
      });

    expect(inviteRes.status).toBe(201);
    expect(inviteRes.body.status).toBe("success");

    const invitedAccount = inviteRes.body.data as {
      id: string;
      plan: string;
      onboarding_mode: string;
      activation_sent: boolean;
      temporary_password: string | null;
    };
    trackWorkspace(invitedAccount.id);

    expect(invitedAccount.plan).toBe("professional");
    expect(invitedAccount.onboarding_mode).toBe("invite");
    expect(invitedAccount.activation_sent).toBe(true);
    expect(invitedAccount.temporary_password).toBeNull();

    const tempPasswordRes = await request(app)
      .post("/api/provider/individuals")
      .set(authHeader(provider.token))
      .send({
        name: "Temp Password Customer",
        email: `temp-${uuidv4()}@example.com`,
        billing_email: `temp-billing-${uuidv4()}@example.com`,
        plan: "starter",
        onboarding_mode: "temp_password",
      });

    expect(tempPasswordRes.status).toBe(201);

    const tempPasswordAccount = tempPasswordRes.body.data as {
      id: string;
      user_email: string;
      display_name: string;
      status: string;
      user_id: string;
      onboarding_mode: string;
      activation_sent: boolean;
      temporary_password: string | null;
    };
    trackWorkspace(tempPasswordAccount.id);

    expect(tempPasswordAccount.onboarding_mode).toBe("temp_password");
    expect(tempPasswordAccount.activation_sent).toBe(false);
    expect(tempPasswordAccount.temporary_password).toEqual(expect.any(String));
    const individualCreateAnalytics = db
      .prepare(
        `SELECT id
         FROM analytics_events
         WHERE event_name = 'individual.created'
           AND entity_id = ?
           AND individual_account_id = ?
           AND user_id = ?`,
      )
      .get(tempPasswordAccount.id, tempPasswordAccount.id, provider.id) as
      | { id: string }
      | undefined;
    expect(individualCreateAnalytics?.id).toEqual(expect.any(String));

    const directUserRow = db
      .prepare(
        `SELECT school_id, individual_account_id
         FROM users
         WHERE id = ?`,
      )
      .get(tempPasswordAccount.user_id) as
      | { school_id: string | null; individual_account_id: string | null }
      | undefined;
    expect(directUserRow).toEqual({
      school_id: null,
      individual_account_id: tempPasswordAccount.id,
    });

    const directAuditRows = db
      .prepare(
        `SELECT school_id, individual_account_id
         FROM audit_logs
         WHERE individual_account_id = ?
           AND action IN ('CREATE_ACCOUNT', 'REGISTER', 'CREATE_INDIVIDUAL')`,
      )
      .all(tempPasswordAccount.id) as Array<{
      school_id: string | null;
      individual_account_id: string | null;
    }>;
    expect(directAuditRows.length).toBeGreaterThanOrEqual(3);
    expect(
      directAuditRows.every(
        (row) =>
          row.school_id === null &&
          row.individual_account_id === tempPasswordAccount.id,
      ),
    ).toBe(true);

    const directoryRes = await request(app)
      .get("/api/provider/clients")
      .set(authHeader(provider.token))
      .query({ audience: "individual", q: tempPasswordAccount.user_email });
    expect(directoryRes.status).toBe(200);
    expect(
      directoryRes.body.data.some(
        (row: { individual_account_id?: string | null }) =>
          row.individual_account_id === tempPasswordAccount.id,
      ),
    ).toBe(true);

    const patchRes = await request(app)
      .patch(`/api/provider/individuals/${tempPasswordAccount.id}`)
      .set(authHeader(provider.token))
      .send({
        display_name: "Temp Password Customer Prime",
        billing_email: `updated-${uuidv4()}@example.com`,
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.display_name).toBe(
      "Temp Password Customer Prime",
    );
    const individualProfileAudit = db
      .prepare(
        `SELECT id
         FROM audit_logs
         WHERE action = 'PROVIDER_INDIVIDUAL_PROFILE_UPDATED'
           AND entity_id = ?
           AND individual_account_id = ?
           AND user_id = ?`,
      )
      .get(tempPasswordAccount.id, tempPasswordAccount.id, provider.id) as
      | { id: string }
      | undefined;
    expect(individualProfileAudit?.id).toEqual(expect.any(String));
    const individualProfileAnalytics = db
      .prepare(
        `SELECT id
         FROM analytics_events
         WHERE event_name = 'individual.profile_updated'
           AND entity_id = ?
           AND individual_account_id = ?
           AND user_id = ?`,
      )
      .get(tempPasswordAccount.id, tempPasswordAccount.id, provider.id) as
      | { id: string }
      | undefined;
    expect(individualProfileAnalytics?.id).toEqual(expect.any(String));

    const planRes = await request(app)
      .post(`/api/provider/individuals/${tempPasswordAccount.id}/plan`)
      .set(authHeader(provider.token))
      .send({ plan: "enterprise", notes: "Expanded direct plan" });
    expect(planRes.status).toBe(200);
    expect(planRes.body.data.plan).toBe("enterprise");

    const suspendRes = await request(app)
      .post(`/api/provider/individuals/${tempPasswordAccount.id}/suspend`)
      .set(authHeader(provider.token))
      .send({ notes: "Manual hold for review" });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.status).toBe("suspended");
    expect(suspendRes.body.data.is_active).toBe(0);

    const activateRes = await request(app)
      .post(`/api/provider/individuals/${tempPasswordAccount.id}/activate`)
      .set(authHeader(provider.token))
      .send({ notes: "Resolved and reactivated" });
    expect(activateRes.status).toBe(200);
    expect(activateRes.body.data.status).toBe("active");
    expect(activateRes.body.data.is_active).toBe(1);

    const individualOperationAuditRows = db
      .prepare(
        `SELECT action, school_id, individual_account_id
         FROM audit_logs
         WHERE entity_id = ?
           AND individual_account_id = ?
           AND action IN (
             'PROVIDER_INDIVIDUAL_PLAN_CHANGED',
             'PROVIDER_INDIVIDUAL_LIFECYCLE_UPDATED'
           )`,
      )
      .all(tempPasswordAccount.id, tempPasswordAccount.id) as Array<{
      action: string;
      school_id: string | null;
      individual_account_id: string | null;
    }>;
    const individualOperationAuditActions = individualOperationAuditRows.map(
      (row) => row.action,
    );
    expect(individualOperationAuditActions).toEqual(
      expect.arrayContaining([
        "PROVIDER_INDIVIDUAL_PLAN_CHANGED",
        "PROVIDER_INDIVIDUAL_LIFECYCLE_UPDATED",
      ]),
    );
    expect(
      individualOperationAuditActions.filter(
        (action) => action === "PROVIDER_INDIVIDUAL_LIFECYCLE_UPDATED",
      ),
    ).toHaveLength(2);
    expect(
      individualOperationAuditRows.every(
        (row) =>
          row.school_id === "platform" &&
          row.individual_account_id === tempPasswordAccount.id,
      ),
    ).toBe(true);

    const individualOperationAnalyticsRows = db
      .prepare(
        `SELECT event_name, individual_account_id, entity_id
         FROM analytics_events
         WHERE entity_id = ?
           AND individual_account_id = ?
           AND event_name IN (
             'individual.plan_changed',
             'individual.lifecycle_updated'
           )`,
      )
      .all(tempPasswordAccount.id, tempPasswordAccount.id) as Array<{
      event_name: string;
      individual_account_id: string | null;
      entity_id: string | null;
    }>;
    const individualOperationAnalyticsNames =
      individualOperationAnalyticsRows.map((row) => row.event_name);
    expect(individualOperationAnalyticsNames).toEqual(
      expect.arrayContaining([
        "individual.plan_changed",
        "individual.lifecycle_updated",
      ]),
    );
    expect(
      individualOperationAnalyticsNames.filter(
        (eventName) => eventName === "individual.lifecycle_updated",
      ),
    ).toHaveLength(2);
    expect(
      individualOperationAnalyticsRows.every(
        (row) =>
          row.individual_account_id === tempPasswordAccount.id &&
          row.entity_id === tempPasswordAccount.id,
      ),
    ).toBe(true);

    const billingEventRes = await request(app)
      .post(`/api/provider/individuals/${tempPasswordAccount.id}/billing-events`)
      .set(authHeader(provider.token))
      .send({
        event_type: "note",
        notes: "Manual provider note",
      });
    expect(billingEventRes.status).toBe(201);
    expect(
      billingEventRes.body.data.history.some(
        (event: { notes?: string | null }) =>
          event.notes === "Manual provider note",
      ),
    ).toBe(true);
    const individualBillingAudit = db
      .prepare(
        `SELECT id
         FROM audit_logs
         WHERE action = 'PROVIDER_BILLING_EVENT_RECORDED'
           AND entity_id = ?
           AND individual_account_id = ?`,
      )
      .get(tempPasswordAccount.id, tempPasswordAccount.id) as
      | { id: string }
      | undefined;
    expect(individualBillingAudit?.id).toEqual(expect.any(String));
    const individualBillingAnalytics = db
      .prepare(
        `SELECT id
         FROM analytics_events
         WHERE event_name = 'billing.event_recorded'
           AND entity_id = ?
           AND individual_account_id = ?`,
      )
      .get(tempPasswordAccount.id, tempPasswordAccount.id) as
      | { id: string }
      | undefined;
    expect(individualBillingAnalytics?.id).toEqual(expect.any(String));

    const supportRes = await request(app)
      .get(`/api/provider/individuals/${tempPasswordAccount.id}/support`)
      .set(authHeader(provider.token));
    expect(supportRes.status).toBe(200);
    expect(Array.isArray(supportRes.body.data)).toBe(true);
  });

  it("stores one provider broadcast record and fans notifications out with a shared broadcast id", async () => {
    const provider = createProviderUser("broadcasts");

    const schoolRes = await request(app)
      .post("/api/provider/schools")
      .set(authHeader(provider.token))
      .send({
        name: `Broadcast School ${Date.now()}`,
        email: `broadcast-school-${uuidv4()}@example.com`,
        admin_name: "Broadcast Admin",
        admin_email: `broadcast-admin-${uuidv4()}@example.com`,
        plan: "professional",
      });
    const school = schoolRes.body.data as { id: string };
    trackWorkspace(school.id);

    const individualRes = await request(app)
      .post("/api/provider/individuals")
      .set(authHeader(provider.token))
      .send({
        name: "Broadcast Individual",
        email: `broadcast-individual-${uuidv4()}@example.com`,
        billing_email: `broadcast-billing-${uuidv4()}@example.com`,
        onboarding_mode: "temp_password",
      });
    const individual = individualRes.body.data as { id: string };
    trackWorkspace(individual.id);

    const targetsRes = await request(app)
      .get("/api/provider/broadcasts/targets")
      .set(authHeader(provider.token));
    expect(targetsRes.status).toBe(200);
    expect(
      targetsRes.body.data.schools.some(
        (target: { id: string }) => target.id === school.id,
      ),
    ).toBe(true);
    expect(
      targetsRes.body.data.individuals.some(
        (target: { id: string }) => target.id === individual.id,
      ),
    ).toBe(true);

    const previewRes = await request(app)
      .post("/api/provider/broadcasts/preview")
      .set(authHeader(provider.token))
      .send({
        audience: "all",
        target_mode: "selected",
        school_ids: [school.id],
        individual_account_ids: [individual.id],
      });
    expect(previewRes.status).toBe(200);
    expect(previewRes.body.data.school_count).toBe(1);
    expect(previewRes.body.data.individual_count).toBe(1);
    expect(previewRes.body.data.target_count).toBe(2);

    const broadcastRes = await request(app)
      .post("/api/provider/broadcasts")
      .set(authHeader(provider.token))
      .send({
        title: "Provider Operations Notice",
        message: "Lifecycle and billing updates are now live.",
        type: "warning",
        audience: "all",
        target_mode: "selected",
        school_ids: [school.id],
        individual_account_ids: [individual.id],
      });

    expect(broadcastRes.status).toBe(201);
    expect(broadcastRes.body.data.target_count).toBe(2);
    expect(broadcastRes.body.data.delivered_count).toBe(2);

    const broadcastId = broadcastRes.body.data.id as string;
    const broadcastRow = db
      .prepare(
        `SELECT id, target_count, delivered_count
         FROM provider_broadcasts
         WHERE id = ?`,
      )
      .get(broadcastId) as
      | { id: string; target_count: number; delivered_count: number }
      | undefined;
    expect(broadcastRow?.id).toBe(broadcastId);
    expect(broadcastRow?.target_count).toBe(2);
    expect(broadcastRow?.delivered_count).toBe(2);

    const notifications = db
      .prepare(
        `SELECT school_id, individual_account_id
         FROM notifications
         WHERE broadcast_id = ?`,
      )
      .all(broadcastId) as Array<{
      school_id: string | null;
      individual_account_id: string | null;
    }>;

    expect(notifications).toHaveLength(2);
    expect(
      notifications.some(
        (row) => row.school_id === school.id && row.individual_account_id === null,
      ),
    ).toBe(true);
    expect(
      notifications.some(
        (row) =>
          row.school_id === null && row.individual_account_id === individual.id,
      ),
    ).toBe(true);

    const historyRes = await request(app)
      .get("/api/provider/broadcasts")
      .set(authHeader(provider.token));
    expect(historyRes.status).toBe(200);
    expect(
      historyRes.body.data.some((row: { id: string }) => row.id === broadcastId),
    ).toBe(true);

    const emptySelectionRes = await request(app)
      .post("/api/provider/broadcasts/preview")
      .set(authHeader(provider.token))
      .send({
        audience: "schools",
        target_mode: "selected",
        school_ids: [],
      });
    expect(emptySelectionRes.status).toBe(400);
  });

  it("updates provider support tickets and exposes queue summary deltas for school and individual audiences", async () => {
    const provider = createProviderUser("support");
    const secondaryProviderOwner = createProviderUser("support-secondary");
    const baselineSummaryRes = await request(app)
      .get("/api/provider/support/summary")
      .set(authHeader(provider.token));
    expect(baselineSummaryRes.status).toBe(200);

    const schoolRes = await request(app)
      .post("/api/provider/schools")
      .set(authHeader(provider.token))
      .send({
        name: `Support School ${Date.now()}`,
        email: `support-school-${uuidv4()}@example.com`,
        admin_name: "Support Admin",
        admin_email: `support-admin-${uuidv4()}@example.com`,
      });
    const school = schoolRes.body.data as { id: string; admin_user_id: string };
    trackWorkspace(school.id);

    const individualRes = await request(app)
      .post("/api/provider/individuals")
      .set(authHeader(provider.token))
      .send({
        name: "Support Individual",
        email: `support-individual-${uuidv4()}@example.com`,
        billing_email: `support-billing-${uuidv4()}@example.com`,
        onboarding_mode: "temp_password",
      });
    const individual = individualRes.body.data as { id: string; user_id: string };
    const expectedIndividualAccountName = "Support's Account";
    trackWorkspace(individual.id);

    const schoolTicketId = uuidv4();
    const individualTicketId = uuidv4();
    db.prepare(
      `INSERT INTO support_tickets (
         id,
         user_id,
         subject,
         category,
         priority,
         message,
         status,
         school_id,
         individual_account_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      schoolTicketId,
      school.admin_user_id,
      "Provider console test school ticket",
      "billing",
      "Medium",
      "School billing needs review.",
      "open",
      school.id,
      null,
    );
    db.prepare(
      `INSERT INTO support_tickets (
         id,
         user_id,
         subject,
         category,
         priority,
         message,
         status,
         school_id,
         individual_account_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      individualTicketId,
      individual.user_id,
      "Provider console test individual ticket",
      "account",
      "High",
      "Direct individual account needs help.",
      "open",
      individual.id,
      individual.id,
    );

    const summaryRes = await request(app)
      .get("/api/provider/support/summary")
      .set(authHeader(provider.token));
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.open).toBe(
      baselineSummaryRes.body.data.open + 2,
    );
    expect(summaryRes.body.data.schoolTickets).toBe(
      baselineSummaryRes.body.data.schoolTickets + 1,
    );
    expect(summaryRes.body.data.individualTickets).toBe(
      baselineSummaryRes.body.data.individualTickets + 1,
    );
    expect(typeof summaryRes.body.data.slaBreached).toBe("number");
    expect(typeof summaryRes.body.data.dueWithin24Hours).toBe("number");
    expect(typeof summaryRes.body.data.averageFirstResponseHours).toBe("number");
    expect(typeof summaryRes.body.data.averageResolutionHours).toBe("number");

    const listRes = await request(app)
      .get("/api/provider/support/tickets")
      .set(authHeader(provider.token))
      .query({
        q: "Provider console test",
        audience: "individual",
        status: "open",
        priority: "High",
      });
    expect(listRes.status).toBe(200);
    expect(
      listRes.body.data.some((ticket: { id: string }) => ticket.id === individualTicketId),
    ).toBe(true);

    const assigneesRes = await request(app)
      .get("/api/provider/support/assignees")
      .set(authHeader(provider.token));
    expect(assigneesRes.status).toBe(200);
    expect(
      assigneesRes.body.data.some(
        (assignee: { id: string }) => assignee.id === provider.id,
      ),
    ).toBe(true);
    expect(
      assigneesRes.body.data.some(
        (assignee: { id: string }) =>
          assignee.id === secondaryProviderOwner.id,
      ),
    ).toBe(true);

    const updateRes = await request(app)
      .patch(`/api/provider/support/tickets/${individualTicketId}`)
      .set(authHeader(provider.token))
      .send({
        status: "resolved",
        priority: "Urgent",
        assigned_provider_id: provider.id,
        resolution_notes: "Resolved directly from the provider console.",
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.status).toBe("resolved");
    expect(updateRes.body.data.priority).toBe("Urgent");
    expect(updateRes.body.data.audience).toBe("individual");
    expect(updateRes.body.data.individual_account_name).toBe(
      expectedIndividualAccountName,
    );
    expect(updateRes.body.data.assigned_provider_id).toBe(provider.id);
    expect(updateRes.body.data.resolution_notes).toBe(
      "Resolved directly from the provider console.",
    );
    expect(updateRes.body.data.resolved_at).toEqual(expect.any(String));

    const schoolAdminAssignee = createTestUser({
      role: "admin",
      school_id: school.id,
      email: `support-school-assignee-${uuidv4()}@example.com`,
      name: "School Support Assignee",
    });
    const invalidSchoolAdminAssigneeRes = await request(app)
      .patch(`/api/provider/support/tickets/${individualTicketId}`)
      .set(authHeader(provider.token))
      .send({ assigned_provider_id: schoolAdminAssignee.id });
    expect(invalidSchoolAdminAssigneeRes.status).toBe(400);
    expect(invalidSchoolAdminAssigneeRes.body.message).toBe(
      "Assigned provider must be an active provider owner.",
    );

    const regularProviderAssignee = trackUser(
      createTestUser({
        role: "provider",
        school_id: null,
        is_super_admin: 0,
        email: `support-regular-provider-${uuidv4()}@example.com`,
        name: "Regular Provider",
      }),
    );
    const invalidRegularProviderAssigneeRes = await request(app)
      .patch(`/api/provider/support/tickets/${individualTicketId}`)
      .set(authHeader(provider.token))
      .send({ assigned_provider_id: regularProviderAssignee.id });
    expect(invalidRegularProviderAssigneeRes.status).toBe(400);
    expect(invalidRegularProviderAssigneeRes.body.message).toBe(
      "Assigned provider must be an active provider owner.",
    );

    const inactiveOwnerAssignee = trackUser(
      createTestUser({
        role: "provider",
        school_id: null,
        is_super_admin: 1,
        is_active: 0,
        email: `support-inactive-provider-${uuidv4()}@example.com`,
        name: "Inactive Provider Owner",
      }),
    );
    const invalidInactiveOwnerAssigneeRes = await request(app)
      .patch(`/api/provider/support/tickets/${individualTicketId}`)
      .set(authHeader(provider.token))
      .send({ assigned_provider_id: inactiveOwnerAssignee.id });
    expect(invalidInactiveOwnerAssigneeRes.status).toBe(400);
    expect(invalidInactiveOwnerAssigneeRes.body.message).toBe(
      "Assigned provider must be an active provider owner.",
    );

    const clearRes = await request(app)
      .patch(`/api/provider/support/tickets/${individualTicketId}`)
      .set(authHeader(provider.token))
      .send({
        status: "in-progress",
        assigned_provider_id: null,
        resolution_notes: null,
      });
    expect(clearRes.status).toBe(200);
    expect(clearRes.body.data.status).toBe("in-progress");
    expect(clearRes.body.data.audience).toBe("individual");
    expect(clearRes.body.data.individual_account_name).toBe(
      expectedIndividualAccountName,
    );
    expect(clearRes.body.data.assigned_provider_id).toBeNull();
    expect(clearRes.body.data.assigned_provider_name).toBeNull();
    expect(clearRes.body.data.resolution_notes).toBeNull();
    expect(clearRes.body.data.resolved_at).toBeNull();

    const closeRes = await request(app)
      .patch(`/api/provider/support/tickets/${individualTicketId}`)
      .set(authHeader(provider.token))
      .send({
        status: "closed",
        priority: "Low",
        assigned_provider_id: secondaryProviderOwner.id,
        resolution_notes: "Closed after provider follow-up.",
      });
    expect(closeRes.status).toBe(200);
    expect(closeRes.body.data.status).toBe("closed");
    expect(closeRes.body.data.priority).toBe("Low");
    expect(closeRes.body.data.assigned_provider_id).toBe(
      secondaryProviderOwner.id,
    );
    expect(closeRes.body.data.resolution_notes).toBe(
      "Closed after provider follow-up.",
    );
    expect(closeRes.body.data.resolved_at).toEqual(expect.any(String));

    const supportAudit = db
      .prepare(
        `SELECT id
         FROM audit_logs
         WHERE action = 'SUPPORT_TICKET_UPDATED'
           AND entity_id = ?`,
      )
      .get(individualTicketId) as { id: string } | undefined;
    expect(supportAudit?.id).toEqual(expect.any(String));

    const supportAnalytics = db
      .prepare(
        `SELECT id
         FROM analytics_events
         WHERE event_name = 'support.ticket_updated'
           AND entity_id = ?`,
      )
      .get(individualTicketId) as { id: string } | undefined;
    expect(supportAnalytics?.id).toEqual(expect.any(String));
  });

  it("rejects invalid provider payloads and query params with validation errors", async () => {
    const provider = createProviderUser("validation");

    const invalidSchoolRes = await request(app)
      .post("/api/provider/schools")
      .set(authHeader(provider.token))
      .send({
        name: "X",
        admin_email: "not-an-email",
      });
    expect(invalidSchoolRes.status).toBe(400);

    const whitespaceSchoolRes = await request(app)
      .post("/api/provider/schools")
      .set(authHeader(provider.token))
      .send({
        name: "  ",
        admin_email: `blank-school-${uuidv4()}@example.com`,
      });
    expect(whitespaceSchoolRes.status).toBe(400);

    const invalidActivityQueryRes = await request(app)
      .get("/api/provider/activity")
      .set(authHeader(provider.token))
      .query({ page: 0, limit: 999 });
    expect(invalidActivityQueryRes.status).toBe(400);

    const invalidActivityEntityRes = await request(app)
      .get("/api/provider/activity")
      .set(authHeader(provider.token))
      .query({ entity_type: "NOT_A_PROVIDER_ENTITY" });
    expect(invalidActivityEntityRes.status).toBe(400);

    const invalidIndividualRes = await request(app)
      .post("/api/provider/individuals")
      .set(authHeader(provider.token))
      .send({
        name: "A",
        email: "invalid",
      });
    expect(invalidIndividualRes.status).toBe(400);

    const whitespaceIndividualRes = await request(app)
      .post("/api/provider/individuals")
      .set(authHeader(provider.token))
      .send({
        name: "  ",
        email: `blank-individual-${uuidv4()}@example.com`,
      });
    expect(whitespaceIndividualRes.status).toBe(400);

    const invalidSettingsRes = await request(app)
      .patch("/api/provider/settings/profile")
      .set(authHeader(provider.token))
      .send({
        support_email: "not-an-email",
      });
    expect(invalidSettingsRes.status).toBe(400);

    const whitespaceSettingsRes = await request(app)
      .patch("/api/provider/settings/profile")
      .set(authHeader(provider.token))
      .send({
        display_name: "  ",
      });
    expect(whitespaceSettingsRes.status).toBe(400);

    const invalidIntegrationKeyRes = await request(app)
      .post("/api/provider/settings/integrations/not-real/test")
      .set(authHeader(provider.token));
    expect(invalidIntegrationKeyRes.status).toBe(400);

    const invalidAssigneeIdRes = await request(app)
      .patch("/api/provider/support/tickets/not-real")
      .set(authHeader(provider.token))
      .send({ assigned_provider_id: "   " });
    expect(invalidAssigneeIdRes.status).toBe(400);

    const whitespaceBroadcastRes = await request(app)
      .post("/api/provider/broadcasts")
      .set(authHeader(provider.token))
      .send({
        title: "   ",
        message: "Valid message body.",
      });
    expect(whitespaceBroadcastRes.status).toBe(400);

    const invalidComplianceYearRes = await request(app)
      .get("/api/provider/compliance/reports")
      .set(authHeader(provider.token))
      .query({ year: "202" });
    expect(invalidComplianceYearRes.status).toBe(400);
  });

  it("returns provider settings, marketplace, billing, analytics, growth, compliance, and overview data", async () => {
    const provider = createProviderUser("intelligence");
    providerSecurityFixtureUserIds.add(provider.id);
    db.prepare(
      `INSERT INTO session_registry (
         id,
         user_id,
         refresh_token_hash,
         ip_address,
         user_agent,
         created_at,
         last_seen_at,
         expires_at
       ) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, datetime('now', '+1 hour'))`,
    ).run(
      uuidv4(),
      provider.id,
      `provider-session-${uuidv4()}`,
      "127.0.0.1",
      "provider-console-test",
    );
    db.prepare(
      `INSERT INTO audit_logs (
         id,
         user_id,
         action,
         entity_type,
         entity_id,
         details,
         school_id,
         created_at
       ) VALUES (?, ?, ?, ?, ?, ?, 'platform', CURRENT_TIMESTAMP)`,
    ).run(
      uuidv4(),
      provider.id,
      "LOGIN",
      "USER",
      provider.id,
      "Provider test login.",
    );
    db.prepare(
      `INSERT INTO audit_logs (
         id,
         user_id,
         action,
         entity_type,
         entity_id,
         details,
         school_id,
         created_at
       ) VALUES (?, ?, ?, ?, ?, ?, 'platform', CURRENT_TIMESTAMP)`,
    ).run(
      uuidv4(),
      provider.id,
      "LOGIN_FAILED",
      "USER",
      provider.id,
      "Provider test failed login.",
    );

    const settingsRes = await request(app)
      .get("/api/provider/settings/overview")
      .set(authHeader(provider.token));
    expect(settingsRes.status).toBe(200);
    expect(settingsRes.body.data.profile.login_email).toBe(provider.email);
    expect(settingsRes.body.data.theme.primary).toEqual(expect.any(String));
    expect(Array.isArray(settingsRes.body.data.integrations)).toBe(true);
    expect(typeof settingsRes.body.data.integration_posture.configured).toBe(
      "number",
    );
    expect(
      ["ready", "degraded"].includes(settingsRes.body.data.readiness.status),
    ).toBe(true);

    const saveProfileRes = await request(app)
      .patch("/api/provider/settings/profile")
      .set(authHeader(provider.token))
      .send({
        display_name: "Flagship Console Ops",
        company_name: "GrowYourNeed Platform",
        support_email: "provider-support@example.com",
      });
    expect(saveProfileRes.status).toBe(200);
    expect(saveProfileRes.body.data.display_name).toBe("Flagship Console Ops");

    const saveThemeRes = await request(app)
      .patch("/api/provider/settings/theme")
      .set(authHeader(provider.token))
      .send({
        primary: "#123456",
        accent: "#fedcba",
      });
    expect(saveThemeRes.status).toBe(200);
    expect(saveThemeRes.body.data.primary).toBe("#123456");
    expect(saveThemeRes.body.data.accent).toBe("#fedcba");

    const profileSettingsAudit = db
      .prepare(
        `SELECT id
         FROM audit_logs
         WHERE action = 'PROVIDER_SETTINGS_PROFILE_UPDATED'
           AND entity_id = ?
           AND school_id = 'platform'`,
      )
      .get(provider.id) as { id: string } | undefined;
    expect(profileSettingsAudit?.id).toEqual(expect.any(String));

    const profileSettingsAnalytics = db
      .prepare(
        `SELECT id
         FROM analytics_events
         WHERE event_name = 'settings.profile_updated'
           AND entity_id = ?`,
      )
      .get(provider.id) as { id: string } | undefined;
    expect(profileSettingsAnalytics?.id).toEqual(expect.any(String));

    const themeSettingsAudit = db
      .prepare(
        `SELECT id
         FROM audit_logs
         WHERE action = 'PROVIDER_SETTINGS_THEME_UPDATED'
           AND entity_id = 'provider_theme'
           AND school_id = 'platform'`,
      )
      .get() as { id: string } | undefined;
    expect(themeSettingsAudit?.id).toEqual(expect.any(String));

    const themeSettingsAnalytics = db
      .prepare(
        `SELECT id
         FROM analytics_events
         WHERE event_name = 'settings.theme_updated'
           AND entity_id = 'provider_theme'`,
      )
      .get() as { id: string } | undefined;
    expect(themeSettingsAnalytics?.id).toEqual(expect.any(String));

    const refreshedSettingsRes = await request(app)
      .get("/api/provider/settings/overview")
      .set(authHeader(provider.token));
    expect(refreshedSettingsRes.status).toBe(200);
    expect(refreshedSettingsRes.body.data.profile.display_name).toBe(
      "Flagship Console Ops",
    );
    expect(refreshedSettingsRes.body.data.theme.primary).toBe("#123456");
    expect(typeof refreshedSettingsRes.body.data.webhook_observability.success_rate).toBe(
      "number",
    );

    const integrationHealthRes = await request(app)
      .get("/api/provider/settings/integrations/health")
      .set(authHeader(provider.token));
    expect(integrationHealthRes.status).toBe(200);
    expect(Array.isArray(integrationHealthRes.body.data)).toBe(true);
    expect(
      integrationHealthRes.body.data.some(
        (result: { key: string; tested_at: string; details: object }) =>
          result.key === "database" &&
          typeof result.tested_at === "string" &&
          typeof result.details === "object",
      ),
    ).toBe(true);

    const databaseIntegrationTestRes = await request(app)
      .post("/api/provider/settings/integrations/database/test")
      .set(authHeader(provider.token));
    expect(databaseIntegrationTestRes.status).toBe(200);
    expect(databaseIntegrationTestRes.body.data.key).toBe("database");
    expect(databaseIntegrationTestRes.body.data.state).toBe("healthy");
    expect(databaseIntegrationTestRes.body.data.summary).toEqual(expect.any(String));

    const marketplaceRes = await request(app)
      .get("/api/provider/marketplace/overview")
      .set(authHeader(provider.token));
    expect(marketplaceRes.status).toBe(200);
    expect(marketplaceRes.body.data.modules.length).toBeGreaterThan(0);

    const firstModule = marketplaceRes.body.data.modules[0] as { key: string };
    const marketplacePatchRes = await request(app)
      .patch(`/api/provider/marketplace/modules/${firstModule.key}`)
      .set(authHeader(provider.token))
      .send({
        featured: true,
        badge: "Provider Pick",
        tagline: "Launch-ready school operations",
        marketing_copy:
          "Promote the module for schools that need a complete operations surface.",
        accent: "#2f9fb4",
        plan_availability: ["professional", "enterprise"],
        sort_order: 2,
      });
    expect(marketplacePatchRes.status).toBe(200);
    expect(marketplacePatchRes.body.data.key).toBe(firstModule.key);
    expect(marketplacePatchRes.body.data.featured).toBe(true);
    expect(marketplacePatchRes.body.data.badge).toBe("Provider Pick");
    expect(marketplacePatchRes.body.data.tagline).toBe(
      "Launch-ready school operations",
    );
    expect(marketplacePatchRes.body.data.marketing_copy).toBe(
      "Promote the module for schools that need a complete operations surface.",
    );
    expect(marketplacePatchRes.body.data.accent).toBe("#2f9fb4");
    expect(marketplacePatchRes.body.data.plan_availability).toEqual([
      "professional",
      "enterprise",
    ]);
    expect(marketplacePatchRes.body.data.sort_order).toBe(2);

    const marketplaceAudit = db
      .prepare(
        `SELECT id
         FROM audit_logs
         WHERE action = 'MARKETPLACE_MODULE_UPDATED'
           AND entity_id = ?`,
      )
      .get(firstModule.key) as { id: string } | undefined;
    expect(marketplaceAudit?.id).toEqual(expect.any(String));

    const marketplaceAnalytics = db
      .prepare(
        `SELECT id
         FROM analytics_events
         WHERE event_name = 'marketplace.module_updated'
           AND entity_id = ?`,
      )
      .get(firstModule.key) as { id: string } | undefined;
    expect(marketplaceAnalytics?.id).toEqual(expect.any(String));

    const statsRes = await request(app)
      .get("/api/provider/stats")
      .set(authHeader(provider.token));
    expect(statsRes.status).toBe(200);
    expect(typeof statsRes.body.data.totalSchools).toBe("number");

    const commandCenterRes = await request(app)
      .get("/api/provider/command-center")
      .set(authHeader(provider.token));
    expect(commandCenterRes.status).toBe(200);
    expect(commandCenterRes.body.status).toBe("success");
    expect(commandCenterRes.body.data.portfolio.total_schools).toBe(
      statsRes.body.data.totalSchools,
    );
    expect(typeof commandCenterRes.body.data.revenue.lifetime).toBe("number");
    expect(typeof commandCenterRes.body.data.support.sla_breached).toBe("number");
    expect(typeof commandCenterRes.body.data.readiness.blockers).toBe("number");
    expect(typeof commandCenterRes.body.data.presence.total_countries).toBe(
      "number",
    );
    expect(Array.isArray(commandCenterRes.body.data.presence.countries)).toBe(
      true,
    );
    expect(typeof commandCenterRes.body.data.operations.medical_records).toBe(
      "number",
    );
    expect(
      typeof commandCenterRes.body.data.operations.transport_live_coverage_rate,
    ).toBe("number");
    expect(typeof commandCenterRes.body.data.security.active_sessions).toBe(
      "number",
    );
    expect(commandCenterRes.body.data.security.active_sessions).toBeGreaterThanOrEqual(
      1,
    );
    expect(commandCenterRes.body.data.security.logins_24h).toBeGreaterThanOrEqual(
      1,
    );
    expect(
      commandCenterRes.body.data.security.failed_logins_24h,
    ).toBeGreaterThanOrEqual(1);
    expect(
      commandCenterRes.body.data.action_items.some(
        (item: { key: string }) => item.key === "security_failed_logins",
      ),
    ).toBe(true);
    expect(Array.isArray(commandCenterRes.body.data.adoption.top_modules)).toBe(
      true,
    );
    expect(Array.isArray(commandCenterRes.body.data.action_items)).toBe(true);

    const activityRes = await request(app)
      .get("/api/provider/activity")
      .set(authHeader(provider.token));
    expect(activityRes.status).toBe(200);
    expect(Array.isArray(activityRes.body.data.items)).toBe(true);
    expect(activityRes.body.data.page).toBe(1);
    expect(activityRes.body.data.limit).toBeGreaterThan(0);
    expect(typeof activityRes.body.data.total).toBe("number");
    expect(typeof activityRes.body.data.total_pages).toBe("number");

    const alertsRes = await request(app)
      .get("/api/provider/alerts")
      .set(authHeader(provider.token));
    expect(alertsRes.status).toBe(200);
    expect(Array.isArray(alertsRes.body.data)).toBe(true);

    const clientsSummaryRes = await request(app)
      .get("/api/provider/clients/summary")
      .set(authHeader(provider.token));
    expect(clientsSummaryRes.status).toBe(200);
    expect(typeof clientsSummaryRes.body.data.total).toBe("number");
    expect(typeof clientsSummaryRes.body.data.staff).toBe("number");
    expect(Array.isArray(clientsSummaryRes.body.data.identityBreakdown)).toBe(true);
    expect(typeof clientsSummaryRes.body.data.activationBreakdown.active).toBe(
      "number",
    );

    const billingSummaryRes = await request(app)
      .get("/api/provider/billing/summary")
      .set(authHeader(provider.token));
    expect(billingSummaryRes.status).toBe(200);
    expect(typeof billingSummaryRes.body.data.total).toBe("number");

    const billingInvoicesRes = await request(app)
      .get("/api/provider/billing/invoices")
      .set(authHeader(provider.token));
    expect(billingInvoicesRes.status).toBe(200);
    expect(Array.isArray(billingInvoicesRes.body.data)).toBe(true);

    const billingPlansRes = await request(app)
      .get("/api/provider/billing/plans")
      .set(authHeader(provider.token));
    expect(billingPlansRes.status).toBe(200);
    expect(Array.isArray(billingPlansRes.body.data)).toBe(true);

    const analyticsRes = await request(app)
      .get("/api/provider/analytics/overview")
      .set(authHeader(provider.token));
    expect(analyticsRes.status).toBe(200);
    expect(Array.isArray(analyticsRes.body.data.monthlyRevenue)).toBe(true);
    expect(Array.isArray(analyticsRes.body.data.moduleAdoption)).toBe(true);

    const growthRes = await request(app)
      .get("/api/provider/growth/overview")
      .set(authHeader(provider.token));
    expect(growthRes.status).toBe(200);
    expect(typeof growthRes.body.data.funnel.inquiries).toBe("number");
    expect(Array.isArray(growthRes.body.data.trends)).toBe(true);

    const complianceSchoolRes = await request(app)
      .post("/api/provider/schools")
      .set(authHeader(provider.token))
      .send({
        name: `Compliance School ${Date.now()}`,
        email: `compliance-school-${uuidv4()}@example.com`,
        admin_name: "Compliance Admin",
        admin_email: `compliance-admin-${uuidv4()}@example.com`,
        plan: "professional",
      });
    expect(complianceSchoolRes.status).toBe(201);
    const complianceSchool = complianceSchoolRes.body.data as { id: string };
    trackWorkspace(complianceSchool.id);
    const currentComplianceYear = String(new Date().getUTCFullYear());
    const previousComplianceYear = String(Number(currentComplianceYear) - 1);
    db.prepare(
      `INSERT INTO compliance_exports (
         id,
         report_type,
         report_year,
         status,
         file_url,
         generated_by,
         generated_at,
         submitted_at,
         notes,
         school_id
       ) VALUES (?, 'attendance_summary', ?, 'submitted', ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, ?, ?)`,
    ).run(
      uuidv4(),
      currentComplianceYear,
      "/exports/provider-attendance-summary.csv",
      provider.id,
      "Submitted by provider compliance test",
      complianceSchool.id,
    );
    db.prepare(
      `INSERT INTO compliance_exports (
         id,
         report_type,
         report_year,
         status,
         file_url,
         generated_by,
         generated_at,
         submitted_at,
         notes,
         school_id
       ) VALUES (?, 'financial_audit', ?, 'error', NULL, ?, CURRENT_TIMESTAMP, NULL, ?, ?)`,
    ).run(
      uuidv4(),
      previousComplianceYear,
      provider.id,
      "Audit export failed during provider compliance test",
      complianceSchool.id,
    );

    const complianceOverviewRes = await request(app)
      .get("/api/provider/compliance/overview")
      .set(authHeader(provider.token));
    expect(complianceOverviewRes.status).toBe(200);
    expect(Array.isArray(complianceOverviewRes.body.data.reportTypes)).toBe(true);
    expect(complianceOverviewRes.body.data.reportYears).toEqual(
      expect.arrayContaining([currentComplianceYear, previousComplianceYear]),
    );

    const complianceReportsRes = await request(app)
      .get("/api/provider/compliance/reports")
      .set(authHeader(provider.token));
    expect(complianceReportsRes.status).toBe(200);
    expect(Array.isArray(complianceReportsRes.body.data)).toBe(true);

    const filteredComplianceReportsRes = await request(app)
      .get("/api/provider/compliance/reports")
      .set(authHeader(provider.token))
      .query({
        report_type: "attendance_summary",
        status: "submitted",
        year: currentComplianceYear,
      });
    expect(filteredComplianceReportsRes.status).toBe(200);
    const filteredComplianceReports = filteredComplianceReportsRes.body
      .data as ProviderComplianceReport[];
    expect(filteredComplianceReports.length).toBeGreaterThanOrEqual(1);
    expect(
      filteredComplianceReports.every(
        (report) =>
          report.report_type === "attendance_summary" &&
          report.status === "submitted" &&
          report.report_year === currentComplianceYear,
      ),
    ).toBe(true);
    expect(filteredComplianceReports).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          school_id: complianceSchool.id,
          file_url: "/exports/provider-attendance-summary.csv",
          notes: "Submitted by provider compliance test",
        }),
      ]),
    );

    const readinessRes = await request(app).get("/api/health/ready");
    expect([200, 503]).toContain(readinessRes.status);
    expect(["ready", "degraded"]).toContain(readinessRes.body.status);
    expect(Array.isArray(readinessRes.body.data.services)).toBe(true);
    expect(Array.isArray(readinessRes.body.data.blockers)).toBe(true);
    expect(Array.isArray(readinessRes.body.data.warnings)).toBe(true);
  });
});
