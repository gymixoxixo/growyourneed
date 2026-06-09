import request from "supertest";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { qRun } from "../backend/db-query";
import generalRouter from "../backend/routes/general";
import localizationRouter from "../backend/routes/localization";
import securityRouter from "../backend/routes/security";
import systemRouter from "../backend/routes/system";
import { upsertSchoolSetting } from "../backend/services/school-settings";
import { buildApp, cleanupUser, createTestUser } from "./helpers";

const SCHOOL = "test-admin-settings-school";
const OTHER_SCHOOL = "test-admin-settings-other-school";

let app: ReturnType<typeof buildApp>;
let createdUserIds: string[] = [];

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function createSettingsUser(overrides: Parameters<typeof createTestUser>[0]) {
  const user = createTestUser(overrides);
  createdUserIds.push(user.id);
  return user;
}

async function upsertSetting(schoolId: string, key: string, value: string): Promise<void> {
  await upsertSchoolSetting(schoolId, key, value);
}

async function clearSettings(): Promise<void> {
  await qRun("DELETE FROM settings WHERE school_id IN (?, ?)", [SCHOOL, OTHER_SCHOOL]);
}

describe("school admin settings routes", () => {
  beforeAll(async () => {
    app = buildApp(
      { path: "/api/settings/general", router: generalRouter },
      { path: "/api/settings/localization", router: localizationRouter },
      { path: "/api/settings/security", router: securityRouter },
      { path: "/api/system", router: systemRouter },
    );
    await clearSettings();
  });

  afterEach(async () => {
    await clearSettings();
    for (const userId of createdUserIds) {
      cleanupUser(userId);
    }
    createdUserIds = [];
  });

  it("returns and updates school-scoped general settings through the success envelope", async () => {
    const admin = createSettingsUser({
      role: "admin",
      school_id: SCHOOL,
    });
    await upsertSetting(SCHOOL, "general_school_name", "North Campus");
    await upsertSetting(SCHOOL, "general_contact_email", "ops@north.example");
    await upsertSetting(OTHER_SCHOOL, "general_school_name", "Other Campus");

    const getRes = await request(app).get("/api/settings/general").set(authHeader(admin.token));

    expect(getRes.status).toBe(200);
    expect(getRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        school_name: "North Campus",
        contact_email: "ops@north.example",
        phone_number: "",
        address: "",
        academic_year: "2023-2024",
      }),
    });

    const updateRes = await request(app)
      .post("/api/settings/general")
      .set(authHeader(admin.token))
      .send({
        school_name: "Updated Campus",
        contact_email: "",
        phone_number: "+1 555 0100",
        address: "123 School Lane",
        academic_year: "2026-2027",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.status).toBe("success");

    const updated = await request(app).get("/api/settings/general").set(authHeader(admin.token));

    expect(updated.body.data).toEqual(
      expect.objectContaining({
        school_name: "Updated Campus",
        contact_email: "",
        phone_number: "+1 555 0100",
        address: "123 School Lane",
        academic_year: "2026-2027",
      }),
    );
  });

  it("returns and updates school-scoped localization settings through the success envelope", async () => {
    const admin = createSettingsUser({
      role: "admin",
      school_id: SCHOOL,
    });
    await upsertSetting(SCHOOL, "localization_timezone", "Europe/Paris");
    await upsertSetting(OTHER_SCHOOL, "localization_timezone", "Asia/Tokyo");

    const getRes = await request(app)
      .get("/api/settings/localization")
      .set(authHeader(admin.token));

    expect(getRes.status).toBe(200);
    expect(getRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        timezone: "Europe/Paris",
        date_format: "YYYY-MM-DD",
        currency: "USD",
        language: "English",
      }),
    });

    const updateRes = await request(app)
      .post("/api/settings/localization")
      .set(authHeader(admin.token))
      .send({
        timezone: "Africa/Casablanca",
        date_format: "DD/MM/YYYY",
        currency: "MAD",
        language: "Arabic",
      });

    expect(updateRes.status).toBe(200);

    const updated = await request(app)
      .get("/api/settings/localization")
      .set(authHeader(admin.token));

    expect(updated.body.data).toEqual({
      timezone: "Africa/Casablanca",
      date_format: "DD/MM/YYYY",
      currency: "MAD",
      language: "Arabic",
    });
  });

  it("returns and updates system settings as school-scoped rows", async () => {
    const admin = createSettingsUser({
      role: "admin",
      school_id: SCHOOL,
    });
    await upsertSetting(SCHOOL, "backup_frequency", "daily");
    await upsertSetting(OTHER_SCHOOL, "backup_frequency", "weekly");

    const getRes = await request(app).get("/api/system").set(authHeader(admin.token));

    expect(getRes.status).toBe(200);
    expect(getRes.body.status).toBe("success");
    expect(getRes.body.data).toContainEqual({
      key: "backup_frequency",
      value: "daily",
      school_id: SCHOOL,
    });
    expect(getRes.body.data).not.toContainEqual({
      key: "backup_frequency",
      value: "weekly",
      school_id: OTHER_SCHOOL,
    });

    const updateRes = await request(app)
      .post("/api/system")
      .set(authHeader(admin.token))
      .send({
        settings: [
          { key: "backup_frequency", value: "hourly" },
          { key: "maintenance_window", value: "Sunday 02:00" },
        ],
      });

    expect(updateRes.status).toBe(200);

    const updated = await request(app).get("/api/system").set(authHeader(admin.token));

    expect(updated.body.data).toContainEqual({
      key: "backup_frequency",
      value: "hourly",
      school_id: SCHOOL,
    });
    expect(updated.body.data).toContainEqual({
      key: "maintenance_window",
      value: "Sunday 02:00",
      school_id: SCHOOL,
    });
  });

  it("returns and updates school-scoped security settings through the success envelope", async () => {
    const admin = createSettingsUser({
      role: "admin",
      school_id: SCHOOL,
    });
    await upsertSetting(SCHOOL, "security_session_timeout_minutes", "45");
    await upsertSetting(SCHOOL, "security_min_password_length", "10");
    await upsertSetting(SCHOOL, "security_require_uppercase", "false");
    await upsertSetting(OTHER_SCHOOL, "security_session_timeout_minutes", "120");

    const getRes = await request(app).get("/api/settings/security").set(authHeader(admin.token));

    expect(getRes.status).toBe(200);
    expect(getRes.body).toEqual({
      status: "success",
      data: {
        session_timeout_minutes: 45,
        min_password_length: 10,
        require_uppercase: false,
        require_numbers: true,
      },
    });

    const updateRes = await request(app)
      .post("/api/settings/security")
      .set(authHeader(admin.token))
      .send({
        session_timeout_minutes: 60,
        min_password_length: 12,
        require_uppercase: true,
        require_numbers: false,
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual({ status: "success" });

    const updated = await request(app).get("/api/settings/security").set(authHeader(admin.token));

    expect(updated.body).toEqual({
      status: "success",
      data: {
        session_timeout_minutes: 60,
        min_password_length: 12,
        require_uppercase: true,
        require_numbers: false,
      },
    });
  });

  it("denies teacher and student access to school-level settings reads and writes", async () => {
    const teacher = createSettingsUser({
      role: "teacher",
      school_id: SCHOOL,
    });
    const student = createSettingsUser({
      role: "student",
      school_id: SCHOOL,
    });

    for (const user of [teacher, student]) {
      const generalRead = await request(app)
        .get("/api/settings/general")
        .set(authHeader(user.token));
      expect(generalRead.status).toBe(403);

      const localizationWrite = await request(app)
        .post("/api/settings/localization")
        .set(authHeader(user.token))
        .send({ timezone: "UTC" });
      expect(localizationWrite.status).toBe(403);

      const systemRead = await request(app).get("/api/system").set(authHeader(user.token));
      expect(systemRead.status).toBe(403);

      const systemWrite = await request(app)
        .post("/api/system")
        .set(authHeader(user.token))
        .send({ settings: [{ key: "backup_frequency", value: "daily" }] });
      expect(systemWrite.status).toBe(403);

      const securityRead = await request(app)
        .get("/api/settings/security")
        .set(authHeader(user.token));
      expect(securityRead.status).toBe(403);

      const securityWrite = await request(app)
        .post("/api/settings/security")
        .set(authHeader(user.token))
        .send({ session_timeout_minutes: 60 });
      expect(securityWrite.status).toBe(403);
    }
  });

  it("denies school-level settings access to individual and no-school admin users", async () => {
    const noSchoolAdmin = createSettingsUser({
      role: "admin",
      school_id: null,
    });
    const individual = createSettingsUser({
      role: "individual",
      school_id: null,
      individual_account_id: "test-admin-settings-individual",
    });

    const noSchoolRes = await request(app)
      .get("/api/settings/general")
      .set(authHeader(noSchoolAdmin.token));
    expect(noSchoolRes.status).toBe(403);
    expect(noSchoolRes.body.message).toBe("School context is required");

    const individualRes = await request(app)
      .get("/api/settings/localization")
      .set(authHeader(individual.token));
    expect(individualRes.status).toBe(403);

    const noSchoolSystemWrite = await request(app)
      .post("/api/system")
      .set(authHeader(noSchoolAdmin.token))
      .send({ settings: [{ key: "backup_frequency", value: "daily" }] });
    expect(noSchoolSystemWrite.status).toBe(403);
    expect(noSchoolSystemWrite.body.message).toBe("School context is required");

    const noSchoolSecurityRead = await request(app)
      .get("/api/settings/security")
      .set(authHeader(noSchoolAdmin.token));
    expect(noSchoolSecurityRead.status).toBe(403);
    expect(noSchoolSecurityRead.body.message).toBe("School context is required");

    const noSchoolSecurityWrite = await request(app)
      .post("/api/settings/security")
      .set(authHeader(noSchoolAdmin.token))
      .send({ session_timeout_minutes: 60 });
    expect(noSchoolSecurityWrite.status).toBe(403);
    expect(noSchoolSecurityWrite.body.message).toBe("School context is required");
  });

  it("rejects unsupported query params on school-level settings reads", async () => {
    const admin = createSettingsUser({
      role: "admin",
      school_id: SCHOOL,
    });

    const generalRes = await request(app)
      .get("/api/settings/general?preview=true")
      .set(authHeader(admin.token));
    expect(generalRes.status).toBe(400);

    const localizationRes = await request(app)
      .get("/api/settings/localization?preview=true")
      .set(authHeader(admin.token));
    expect(localizationRes.status).toBe(400);

    const systemRes = await request(app)
      .get("/api/system?preview=true")
      .set(authHeader(admin.token));
    expect(systemRes.status).toBe(400);

    const securityRes = await request(app)
      .get("/api/settings/security?preview=true")
      .set(authHeader(admin.token));
    expect(securityRes.status).toBe(400);

    const securityHistoryRes = await request(app)
      .get("/api/settings/security/login-history?preview=true")
      .set(authHeader(admin.token));
    expect(securityHistoryRes.status).toBe(400);

    const invalidSecurityBodyRes = await request(app)
      .post("/api/settings/security")
      .set(authHeader(admin.token))
      .send({
        session_timeout_minutes: 1,
        min_password_length: "12",
        unexpected: true,
      });
    expect(invalidSecurityBodyRes.status).toBe(400);
  });

  it("keeps preferences accessible to authenticated non-admin school users", async () => {
    const teacher = createSettingsUser({
      role: "teacher",
      school_id: SCHOOL,
    });

    const initial = await request(app)
      .get("/api/settings/general/preferences")
      .set(authHeader(teacher.token));

    expect(initial.status).toBe(200);
    expect(initial.body.data).toEqual(
      expect.objectContaining({
        notifications: true,
        compact_mode: false,
        theme: "light",
      }),
    );

    const update = await request(app)
      .post("/api/settings/general/preferences")
      .set(authHeader(teacher.token))
      .send({
        notifications: false,
        compact_mode: true,
        theme: "dark",
      });

    expect(update.status).toBe(200);

    const updated = await request(app)
      .get("/api/settings/general/preferences")
      .set(authHeader(teacher.token));

    expect(updated.body.data).toEqual({
      notifications: false,
      compact_mode: true,
      theme: "dark",
    });

    const sessions = await request(app)
      .get("/api/settings/security/sessions")
      .set(authHeader(teacher.token));

    expect(sessions.status).toBe(200);
    expect(sessions.body).toEqual({ status: "success", data: [] });
  });
});
