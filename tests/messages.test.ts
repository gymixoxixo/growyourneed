import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import messagesRouter from "../backend/routes/messages";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-messages-school";
let app: ReturnType<typeof buildApp>;
let senderToken: string;
let senderId: string;
let receiverId: string;

describe("Messages API", () => {
  beforeAll(() => {
    const sender = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      name: "Sender",
    });
    senderToken = sender.token;
    senderId = sender.id;

    const receiver = createTestUser({
      role: "student",
      school_id: SCHOOL,
      name: "Receiver",
    });
    receiverId = receiver.id;

    app = buildApp({ path: "/api/messages", router: messagesRouter });
  });

  afterAll(() => {
    cleanTable("messages", SCHOOL);
    cleanTable("users", SCHOOL);
  });

  it("sends a message", async () => {
    const res = await request(app)
      .post("/api/messages")
      .set("Authorization", `Bearer ${senderToken}`)
      .send({
        receiver_id: receiverId,
        subject: "Hello",
        content: "Test message body",
      });
    expect(res.status).toBe(201);
    expect(res.body.data.id).toBeDefined();
  });

  it("lists messages for sender", async () => {
    const res = await request(app)
      .get("/api/messages")
      .set("Authorization", `Bearer ${senderToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
  });

  it("returns 401 without token", async () => {
    const res = await request(app).get("/api/messages");
    expect(res.status).toBe(401);
  });
});
