import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import collaborationRouter from "../backend/routes/collaboration";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-collaboration-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-collaboration-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-collaboration-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminUserId: string;
let adminNoSchoolToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let participantUserId: string;
let foreignParticipantId: string;
let foreignRoomId: string;
let archivedRoomId: string;

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

describe("admin collaboration room APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/collaboration", router: collaborationRouter });

    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
      name: "Collaboration Admin",
    });
    adminToken = admin.token;
    adminUserId = admin.id;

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
    participantUserId = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `participant@${EMAIL_DOMAIN}`,
    }).id;
    foreignParticipantId = createTestUser({
      role: "teacher",
      school_id: OTHER_SCHOOL,
      email: `foreign-participant@${EMAIL_DOMAIN}`,
    }).id;

    foreignRoomId = uuidv4();
    archivedRoomId = uuidv4();
    db.prepare(
      `INSERT INTO collaboration_rooms (
         id, name, description, owner_id, status, max_participants,
         participant_ids, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignRoomId,
      "Foreign room",
      "Other school room",
      foreignParticipantId,
      "active",
      10,
      JSON.stringify([foreignParticipantId]),
      OTHER_SCHOOL,
    );
    db.prepare(
      `INSERT INTO collaboration_rooms (
         id, name, description, owner_id, status, max_participants,
         participant_ids, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      archivedRoomId,
      "Archived planning room",
      "Archived local room",
      adminUserId,
      "archived",
      10,
      JSON.stringify([]),
      SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("collaboration_rooms", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows school admins to create, list, read, update, join, leave, and delete rooms", async () => {
    const emptyRes = await request(app)
      .get("/api/collaboration")
      .set(authHeader(adminToken));

    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body).toEqual({
      status: "success",
      data: [
        expect.objectContaining({
          id: archivedRoomId,
          status: "archived",
        }),
      ],
    });
    expect(emptyRes.body).not.toHaveProperty("results");

    const createRes = await request(app)
      .post("/api/collaboration")
      .set(authHeader(adminToken))
      .send({
        name: "Planning Room",
        description: "Weekly collaboration",
        max_participants: 2,
        participant_ids: [participantUserId, participantUserId],
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        name: "Planning Room",
        description: "Weekly collaboration",
        owner_id: adminUserId,
        status: "active",
        max_participants: 2,
        participant_count: 1,
        school_id: SCHOOL,
      }),
    });
    const roomId = String(createRes.body.data.id);

    const listRes = await request(app)
      .get("/api/collaboration?status=active")
      .set(authHeader(adminToken));
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toEqual([
      expect.objectContaining({ id: roomId, participant_count: 1 }),
    ]);

    const archivedListRes = await request(app)
      .get("/api/collaboration?status=archived")
      .set(authHeader(adminToken));
    expect(archivedListRes.status).toBe(200);
    expect(archivedListRes.body.data).toEqual([
      expect.objectContaining({ id: archivedRoomId, status: "archived" }),
    ]);

    const getRes = await request(app)
      .get(`/api/collaboration/${roomId}`)
      .set(authHeader(adminToken));
    expect(getRes.status).toBe(200);
    expect(getRes.body.data).toEqual(expect.objectContaining({ id: roomId }));

    const updateRes = await request(app)
      .put(`/api/collaboration/${roomId}`)
      .set(authHeader(adminToken))
      .send({
        name: "Updated Planning Room",
        description: "",
        max_participants: 5,
        participant_ids: [],
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: roomId,
        name: "Updated Planning Room",
        description: null,
        max_participants: 5,
        participant_count: 0,
      }),
    );

    const joinRes = await request(app)
      .patch(`/api/collaboration/${roomId}/join`)
      .set(authHeader(adminToken));
    expect(joinRes.status).toBe(200);
    expect(joinRes.body.data).toEqual(
      expect.objectContaining({ id: roomId, participant_count: 1 }),
    );

    const duplicateJoinRes = await request(app)
      .patch(`/api/collaboration/${roomId}/join`)
      .set(authHeader(adminToken));
    expect(duplicateJoinRes.status).toBe(400);

    const leaveRes = await request(app)
      .patch(`/api/collaboration/${roomId}/leave`)
      .set(authHeader(adminToken));
    expect(leaveRes.status).toBe(200);
    expect(leaveRes.body.data).toEqual(
      expect.objectContaining({ id: roomId, participant_count: 0 }),
    );

    const deleteRes = await request(app)
      .delete(`/api/collaboration/${roomId}`)
      .set(authHeader(adminToken));
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: roomId },
    });
  });

  it("allows only school admins and denies schoolless admins", async () => {
    for (const token of [
      staffToken,
      teacherToken,
      studentToken,
      parentToken,
      providerToken,
    ]) {
      const res = await request(app)
        .get("/api/collaboration")
        .set(authHeader(token));
      expect(res.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/collaboration")
      .set(authHeader(adminNoSchoolToken));
    expect(schoollessRes.status).toBe(403);
    expect(String(schoollessRes.body.message)).toContain(
      "School-scoped admin access required",
    );
  });

  it("rejects invalid inputs, cross-school participants, and cross-school rooms", async () => {
    const badQueryRes = await request(app)
      .get("/api/collaboration?unexpected=1")
      .set(authHeader(adminToken));
    expect(badQueryRes.status).toBe(400);

    const badStatusRes = await request(app)
      .get("/api/collaboration?status=draft")
      .set(authHeader(adminToken));
    expect(badStatusRes.status).toBe(400);

    const badIdRes = await request(app)
      .get("/api/collaboration/not-a-uuid")
      .set(authHeader(adminToken));
    expect(badIdRes.status).toBe(400);

    const badBodyRes = await request(app)
      .post("/api/collaboration")
      .set(authHeader(adminToken))
      .send({ name: "A", max_participants: 1 });
    expect(badBodyRes.status).toBe(400);

    const unknownBodyKeyRes = await request(app)
      .post("/api/collaboration")
      .set(authHeader(adminToken))
      .send({ name: "Room", status: "closed" });
    expect(unknownBodyKeyRes.status).toBe(400);

    const emptyUpdateRes = await request(app)
      .put(`/api/collaboration/${uuidv4()}`)
      .set(authHeader(adminToken))
      .send({});
    expect(emptyUpdateRes.status).toBe(400);

    const foreignParticipantRes = await request(app)
      .post("/api/collaboration")
      .set(authHeader(adminToken))
      .send({
        name: "Foreign participant",
        participant_ids: [foreignParticipantId],
      });
    expect(foreignParticipantRes.status).toBe(404);

    const overCapacityRes = await request(app)
      .post("/api/collaboration")
      .set(authHeader(adminToken))
      .send({
        name: "Over capacity",
        max_participants: 2,
        participant_ids: [participantUserId, adminUserId, uuidv4()],
      });
    expect(overCapacityRes.status).toBe(404);

    for (const method of ["get", "put", "patch", "delete"] as const) {
      const path =
        method === "patch"
          ? `/api/collaboration/${foreignRoomId}/join`
          : `/api/collaboration/${foreignRoomId}`;
      const req = request(app)[method](path).set(authHeader(adminToken));
      const res =
        method === "put"
          ? await req.send({ name: "Cross-school room" })
          : await req;
      expect(res.status).toBe(404);
    }
  });
});
