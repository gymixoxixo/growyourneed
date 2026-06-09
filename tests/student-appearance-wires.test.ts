import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import appearanceRouter from "../backend/routes/appearance";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-appearance-wires";
const OTHER_SCHOOL = "test-student-appearance-wires-other";

let app: ReturnType<typeof buildApp>;

function seedSchool(id: string) {
  db.prepare(
    `INSERT OR IGNORE INTO schools (
       id,
       name,
       slug,
       tenant_type,
       plan,
       status,
       admin_email
     ) VALUES (?, ?, ?, 'school', 'starter', 'active', ?)`,
  ).run(id, id, id, `${id}@example.com`);
}

function seedAppearanceSetting(schoolId: string, key: string, value: string) {
  seedSchool(schoolId);
  db.prepare("INSERT OR REPLACE INTO settings (key, value, school_id) VALUES (?, ?, ?)").run(
    `appearance_${key}`,
    value,
    schoolId,
  );
}

describe("student appearance wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/settings/appearance",
      router: appearanceRouter,
    });
  });

  afterEach(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      db.prepare("DELETE FROM settings WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
    }
  });

  it("returns merged school-scoped appearance settings to a signed-in student", async () => {
    seedSchool(SCHOOL);
    const user = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `appearance-${uuidv4()}@example.com`,
      name: "Appearance Student",
    });
    seedAppearanceSetting(SCHOOL, "primary_color", "#123456");
    seedAppearanceSetting(SCHOOL, "header_text", "#223344");
    seedAppearanceSetting(OTHER_SCHOOL, "primary_color", "#AA0000");

    const res = await request(app)
      .get("/api/settings/appearance")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(res.body.data).toEqual(
      expect.objectContaining({
        theme: "light",
        primary_color: "#123456",
        header_text: "#223344",
        logo_url: "",
        custom_css: "",
      }),
    );
    expect(res.body.data.primary_color).not.toBe("#AA0000");
  });

  it("rejects unsupported read query input for student appearance settings", async () => {
    seedSchool(SCHOOL);
    const user = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `appearance-query-${uuidv4()}@example.com`,
    });

    const res = await request(app)
      .get("/api/settings/appearance?preview=true")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(400);
  });

  it("requires authentication for appearance settings reads", async () => {
    const res = await request(app).get("/api/settings/appearance");

    expect(res.status).toBe(401);
  });
});
