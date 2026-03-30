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
import { buildApp, cleanupSchoolWorkspace, createTestUser } from "./helpers";

let app: ReturnType<typeof buildApp>;
const createdWorkspaceIds = new Set<string>();

const authHeader = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

const createProviderUser = (label: string) =>
  createTestUser({
    role: "provider",
    school_id: null,
    email: `provider-${label}-${uuidv4()}@example.com`,
    name: "Provider Operator",
  });

const trackWorkspace = (workspaceId: string) => {
  createdWorkspaceIds.add(workspaceId);
  return workspaceId;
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
    );
  });

  afterEach(() => {
    for (const workspaceId of createdWorkspaceIds) {
      cleanupSchoolWorkspace(workspaceId);
    }
    createdWorkspaceIds.clear();
    db.prepare("DELETE FROM provider_profiles").run();
    db.prepare("DELETE FROM provider_broadcasts").run();
    db.prepare("DELETE FROM provider_module_catalog").run();
    db.prepare("DELETE FROM platform_settings").run();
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
    expect(createRes.body.status).toBe("ok");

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

    const detailRes = await request(app)
      .get(`/api/provider/schools/${school.id}`)
      .set(authHeader(provider.token));
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.id).toBe(school.id);

    const usageRes = await request(app)
      .get(`/api/provider/schools/${school.id}/usage`)
      .set(authHeader(provider.token));
    expect(usageRes.status).toBe(200);
    expect(usageRes.body.data.max_students).toBe(500);
    expect(usageRes.body.data.max_teachers).toBe(50);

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

    const billingRes = await request(app)
      .get(`/api/provider/schools/${school.id}/billing`)
      .set(authHeader(provider.token));
    expect(billingRes.status).toBe(200);
    expect(
      billingRes.body.data.events.map(
        (event: { event_type: string }) => event.event_type,
      ),
    ).toEqual(
      expect.arrayContaining([
        "note",
        "plan_change",
        "trial_extension",
        "suspension",
        "reactivation",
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
    expect(inviteRes.body.status).toBe("ok");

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

    const broadcastRes = await request(app)
      .post("/api/provider/broadcasts")
      .set(authHeader(provider.token))
      .send({
        title: "Provider Operations Notice",
        message: "Lifecycle and billing updates are now live.",
        type: "warning",
        audience: "all",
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
      notifications.some((row) => row.individual_account_id === individual.id),
    ).toBe(true);

    const historyRes = await request(app)
      .get("/api/provider/broadcasts")
      .set(authHeader(provider.token));
    expect(historyRes.status).toBe(200);
    expect(
      historyRes.body.data.some((row: { id: string }) => row.id === broadcastId),
    ).toBe(true);
  });

  it("updates provider support tickets and exposes queue summary deltas for school and individual audiences", async () => {
    const provider = createProviderUser("support");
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

    const listRes = await request(app)
      .get("/api/provider/support/tickets")
      .set(authHeader(provider.token))
      .query({
        q: "Provider console test",
        audience: "individual",
        status: "open",
      });
    expect(listRes.status).toBe(200);
    expect(
      listRes.body.data.some((ticket: { id: string }) => ticket.id === individualTicketId),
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
    expect(updateRes.body.data.assigned_provider_id).toBe(provider.id);
    expect(updateRes.body.data.resolution_notes).toBe(
      "Resolved directly from the provider console.",
    );
    expect(updateRes.body.data.resolved_at).toEqual(expect.any(String));
  });

  it("returns provider settings, marketplace, billing, analytics, growth, compliance, and overview data", async () => {
    const provider = createProviderUser("intelligence");

    const settingsRes = await request(app)
      .get("/api/provider/settings/overview")
      .set(authHeader(provider.token));
    expect(settingsRes.status).toBe(200);
    expect(settingsRes.body.data.profile.login_email).toBe(provider.email);
    expect(settingsRes.body.data.theme.primary).toEqual(expect.any(String));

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

    const refreshedSettingsRes = await request(app)
      .get("/api/provider/settings/overview")
      .set(authHeader(provider.token));
    expect(refreshedSettingsRes.status).toBe(200);
    expect(refreshedSettingsRes.body.data.profile.display_name).toBe(
      "Flagship Console Ops",
    );
    expect(refreshedSettingsRes.body.data.theme.primary).toBe("#123456");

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
      });
    expect(marketplacePatchRes.status).toBe(200);
    expect(marketplacePatchRes.body.data.key).toBe(firstModule.key);
    expect(marketplacePatchRes.body.data.featured).toBe(true);
    expect(marketplacePatchRes.body.data.badge).toBe("Provider Pick");

    const statsRes = await request(app)
      .get("/api/provider/stats")
      .set(authHeader(provider.token));
    expect(statsRes.status).toBe(200);
    expect(typeof statsRes.body.data.totalSchools).toBe("number");

    const activityRes = await request(app)
      .get("/api/provider/activity")
      .set(authHeader(provider.token));
    expect(activityRes.status).toBe(200);
    expect(Array.isArray(activityRes.body.data)).toBe(true);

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

    const complianceOverviewRes = await request(app)
      .get("/api/provider/compliance/overview")
      .set(authHeader(provider.token));
    expect(complianceOverviewRes.status).toBe(200);
    expect(Array.isArray(complianceOverviewRes.body.data.reportTypes)).toBe(true);

    const complianceReportsRes = await request(app)
      .get("/api/provider/compliance/reports")
      .set(authHeader(provider.token));
    expect(complianceReportsRes.status).toBe(200);
    expect(Array.isArray(complianceReportsRes.body.data)).toBe(true);
  });
});
