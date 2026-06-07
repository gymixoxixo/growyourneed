import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import buildingsRouter from "../backend/routes/buildings";
import facilitiesRouter from "../backend/routes/facilities";
import inventoryRouter from "../backend/routes/inventory";
import {
  buildApp,
  cleanTable,
  cleanupIndividualWorkspace,
  createIndividualTestWorkspace,
  createTestUser,
} from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-physical-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-physical-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-physical-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminNoSchoolToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let individualToken: string;
let individualAccountId: string;
let foreignInventoryId: string;
let foreignBuildingId: string;
let foreignFacilityId: string;

describe("admin physical operations APIs", () => {
  beforeAll(() => {
    app = buildApp(
      { path: "/api/inventory", router: inventoryRouter },
      { path: "/api/buildings", router: buildingsRouter },
      { path: "/api/facilities", router: facilitiesRouter },
    );

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
    }).token;
    adminNoSchoolToken = createTestUser({
      role: "admin",
      school_id: null,
      email: `admin-no-school@${EMAIL_DOMAIN}`,
    }).token;
    staffToken = createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: `staff@${EMAIL_DOMAIN}`,
    }).token;
    teacherToken = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher@${EMAIL_DOMAIN}`,
    }).token;
    studentToken = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `student@${EMAIL_DOMAIN}`,
    }).token;
    parentToken = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `parent@${EMAIL_DOMAIN}`,
    }).token;
    providerToken = createTestUser({
      role: "provider",
      school_id: null,
      email: `provider@${EMAIL_DOMAIN}`,
      is_super_admin: 1,
    }).token;
    const individual = createIndividualTestWorkspace({
      email: `individual@${EMAIL_DOMAIN}`,
      accountId: `test-individual-physical-${RUN_ID}`,
      accountName: "Physical Ops Individual Test",
    });
    individualToken = individual.token;
    individualAccountId = individual.individual_account_id;

    foreignInventoryId = uuidv4();
    foreignBuildingId = uuidv4();
    foreignFacilityId = uuidv4();

    db.prepare(
      `INSERT INTO inventory (
         id, item_name, category, quantity, minimum_quantity, unit, location,
         status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignInventoryId,
      "Foreign Markers",
      "Supplies",
      12,
      3,
      "box",
      "Other campus",
      "in-stock",
      OTHER_SCHOOL,
    );

    db.prepare(
      `INSERT INTO buildings (
         id, name, code, address, floors, year_built, area_sqft,
         building_type, status, contact_name, contact_phone, contact_email,
         description, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignBuildingId,
      "Foreign Building",
      "FB",
      "Other address",
      2,
      2010,
      10000,
      "academic",
      "active",
      null,
      null,
      null,
      null,
      OTHER_SCHOOL,
    );

    db.prepare(
      `INSERT INTO facilities (
         id, name, type, capacity, location, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignFacilityId,
      "Foreign Lab",
      "laboratory",
      24,
      "Foreign Building",
      "available",
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("inventory", schoolId);
      cleanTable("buildings", schoolId);
      cleanTable("facilities", schoolId);
      cleanTable("users", schoolId);
    }
    cleanupIndividualWorkspace(individualAccountId);
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to manage inventory with strict envelopes and stock updates", async () => {
    const emptyListRes = await request(app)
      .get("/api/inventory")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({ status: "success", data: [] });
    expect(emptyListRes.body).not.toHaveProperty("results");

    const createRes = await request(app)
      .post("/api/inventory")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        item_name: "Whiteboard Markers",
        category: "Supplies",
        quantity: 0,
        minimum_quantity: 0,
        unit: "box",
        location: "Main storage",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        item_name: "Whiteboard Markers",
        category: "Supplies",
        quantity: 0,
        minimum_quantity: 0,
        status: "out-of-stock",
        school_id: SCHOOL,
      }),
    });

    const itemId = String(createRes.body.data.id);
    const updateRes = await request(app)
      .put(`/api/inventory/${itemId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        quantity: 5,
        minimum_quantity: 2,
        category: "",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: itemId,
        category: null,
        quantity: 5,
        minimum_quantity: 2,
        status: "in-stock",
      }),
    );

    const preserveStatusRes = await request(app)
      .put(`/api/inventory/${itemId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        location: "Updated storage",
      });

    expect(preserveStatusRes.status).toBe(200);
    expect(preserveStatusRes.body.data).toEqual(
      expect.objectContaining({
        id: itemId,
        location: "Updated storage",
        status: "in-stock",
      }),
    );

    const deleteRes = await request(app)
      .delete(`/api/inventory/${itemId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: itemId },
    });
  });

  it("allows a school admin to manage buildings and preserve zero-safe fields", async () => {
    const createRes = await request(app)
      .post("/api/buildings")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Science Block",
        code: "SCI",
        floors: 3,
        year_built: 2018,
        area_sqft: 0,
        building_type: "laboratory",
        status: "active",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data).toEqual(
      expect.objectContaining({
        name: "Science Block",
        code: "SCI",
        floors: 3,
        area_sqft: 0,
        building_type: "laboratory",
      }),
    );

    const buildingId = String(createRes.body.data.id);
    const updateRes = await request(app)
      .put(`/api/buildings/${buildingId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        contact_email: "",
        area_sqft: 0,
        status: "renovation",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: buildingId,
        contact_email: null,
        area_sqft: 0,
        status: "renovation",
      }),
    );

    const filteredRes = await request(app)
      .get("/api/buildings?status=renovation")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body).toEqual({
      status: "success",
      data: [
        expect.objectContaining({
          id: buildingId,
          status: "renovation",
        }),
      ],
    });

    const deleteRes = await request(app)
      .delete(`/api/buildings/${buildingId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: buildingId },
    });
  });

  it("allows a school admin to manage facilities and keep capacity zero", async () => {
    const createRes = await request(app)
      .post("/api/facilities")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Room 101",
        type: "classroom",
        capacity: 0,
        location: "Science Block",
        status: "available",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data).toEqual(
      expect.objectContaining({
        name: "Room 101",
        capacity: 0,
        status: "available",
      }),
    );

    const facilityId = String(createRes.body.data.id);
    const updateRes = await request(app)
      .put(`/api/facilities/${facilityId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        capacity: 0,
        location: "",
        status: "maintenance",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: facilityId,
        capacity: 0,
        location: null,
        status: "maintenance",
      }),
    );

    const deleteRes = await request(app)
      .delete(`/api/facilities/${facilityId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: facilityId },
    });
  });

  it("denies physical operations routes to non-admin school roles and providers", async () => {
    const deniedTokens = [
      staffToken,
      teacherToken,
      studentToken,
      parentToken,
      providerToken,
      individualToken,
    ];

    for (const token of deniedTokens) {
      const responses = await Promise.all([
        request(app).get("/api/inventory").set("Authorization", `Bearer ${token}`),
        request(app)
          .post("/api/inventory")
          .set("Authorization", `Bearer ${token}`)
          .send({
            item_name: "Denied Markers",
            quantity: 1,
          }),
        request(app).get("/api/buildings").set("Authorization", `Bearer ${token}`),
        request(app)
          .put(`/api/buildings/${uuidv4()}`)
          .set("Authorization", `Bearer ${token}`)
          .send({
            status: "renovation",
          }),
        request(app).get("/api/facilities").set("Authorization", `Bearer ${token}`),
        request(app)
          .delete(`/api/facilities/${uuidv4()}`)
          .set("Authorization", `Bearer ${token}`),
      ]);

      for (const response of responses) {
        expect(response.status).toBe(403);
      }
    }
  });

  it("rejects school-admin access without a school context", async () => {
    const [listRes, createRes] = await Promise.all([
      request(app)
        .get("/api/inventory")
        .set("Authorization", `Bearer ${adminNoSchoolToken}`),
      request(app)
        .post("/api/buildings")
        .set("Authorization", `Bearer ${adminNoSchoolToken}`)
        .send({ name: "Schoolless Building" }),
    ]);

    expect(listRes.status).toBe(403);
    expect(listRes.body.message).toContain("School-scoped admin access required");
    expect(createRes.status).toBe(403);
    expect(createRes.body.message).toContain("School-scoped admin access required");
  });

  it("rejects invalid params, query strings, create bodies, and empty updates", async () => {
    const [unknownQueryRes, invalidStatusRes, invalidIdRes, emptyUpdateRes] =
      await Promise.all([
        request(app)
          .get("/api/inventory?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/inventory?status=retired")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/buildings/not-a-uuid")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/facilities/${uuidv4()}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({}),
      ]);

    expect(unknownQueryRes.status).toBe(400);
    expect(invalidStatusRes.status).toBe(400);
    expect(invalidIdRes.status).toBe(400);
    expect(emptyUpdateRes.status).toBe(400);

    const unknownBodyRes = await request(app)
      .post("/api/inventory")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        item_name: "Bad Inventory",
        unexpected: true,
      });

    expect(unknownBodyRes.status).toBe(400);

    const invalidCreateRes = await request(app)
      .post("/api/buildings")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Bad Building",
        floors: 0,
      });

    expect(invalidCreateRes.status).toBe(400);
  });

  it("keeps reads, updates, and deletes school-scoped", async () => {
    const [inventoryGetRes, buildingUpdateRes, facilityDeleteRes] =
      await Promise.all([
        request(app)
          .get(`/api/inventory/${foreignInventoryId}`)
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/buildings/${foreignBuildingId}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            status: "renovation",
          }),
        request(app)
          .delete(`/api/facilities/${foreignFacilityId}`)
          .set("Authorization", `Bearer ${adminToken}`),
      ]);

    expect(inventoryGetRes.status).toBe(404);
    expect(buildingUpdateRes.status).toBe(404);
    expect(facilityDeleteRes.status).toBe(404);
  });
});
