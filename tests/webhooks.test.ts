import http, { type IncomingHttpHeaders } from "node:http";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import webhooksRouter from "../backend/routes/webhooks";
import type { Webhook, WebhookDelivery, WebhookSubscriptionEvent } from "../shared/webhooks";
import { buildApp, cleanupSchoolWorkspace, createTestUser } from "./helpers";

interface ReceivedWebhookBody {
  event?: string;
  data?: {
    webhook_id?: string;
    ping?: boolean;
    triggered_by?: string;
    school_id?: string;
  };
  timestamp?: string;
}

interface ReceivedWebhookRequest {
  path: string;
  headers: IncomingHttpHeaders;
  body: ReceivedWebhookBody;
}

const SCHOOL_ID = "webhooks-admin-school";
const app = buildApp({ path: "/api/webhooks", router: webhooksRouter });
const receivedRequests: ReceivedWebhookRequest[] = [];

let token = "";
let userId = "";
let server: http.Server;
let baseUrl = "";

interface CreateTestWebhookPayload {
  name: string;
  path: string;
  events: WebhookSubscriptionEvent[];
  isActive: boolean;
}

function cleanWebhooks(): void {
  db.prepare("DELETE FROM webhook_deliveries WHERE school_id = ?").run(SCHOOL_ID);
  db.prepare("DELETE FROM webhooks WHERE school_id = ?").run(SCHOOL_ID);
}

function listen(serverInstance: http.Server): Promise<void> {
  return new Promise((resolve) => {
    serverInstance.listen(0, "127.0.0.1", () => resolve());
  });
}

function close(serverInstance: http.Server): Promise<void> {
  return new Promise((resolve, reject) => {
    serverInstance.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

async function createWebhook({
  name,
  path,
  events,
  isActive,
}: CreateTestWebhookPayload): Promise<Webhook> {
  const response = await request(app)
    .post("/api/webhooks")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name,
      url: `${baseUrl}${path}`,
      events,
      is_active: isActive,
    });

  expect(response.status).toBe(201);
  return response.body.data as Webhook;
}

async function pingWebhook(webhookId: string) {
  return request(app)
    .post(`/api/webhooks/${webhookId}/ping`)
    .set("Authorization", `Bearer ${token}`)
    .send({});
}

async function fetchWebhookDeliveries(webhookId: string): Promise<WebhookDelivery[]> {
  const deliveriesRes = await request(app)
    .get(`/api/webhooks/${webhookId}/deliveries`)
    .set("Authorization", `Bearer ${token}`);

  expect(deliveriesRes.status).toBe(200);
  return deliveriesRes.body.data as WebhookDelivery[];
}

function assertInvoicePingReceived(invoiceWebhook: Webhook) {
  expect(receivedRequests).toHaveLength(1);
  expect(receivedRequests[0]).toMatchObject({
    path: "/invoice",
    body: {
      event: "invoice.paid",
      data: {
        webhook_id: invoiceWebhook.id,
        ping: true,
        triggered_by: userId,
        school_id: SCHOOL_ID,
      },
    },
  });
  expect(receivedRequests[0].headers["x-eduflow-signature"]).toEqual(
    expect.stringMatching(/^sha256=/),
  );
}

async function assertSingleSuccessfulDelivery(invoiceWebhook: Webhook) {
  const deliveries = await fetchWebhookDeliveries(invoiceWebhook.id);
  expect(deliveries).toHaveLength(1);
  expect(deliveries[0]).toMatchObject({
    webhook_id: invoiceWebhook.id,
    event: "invoice.paid",
    status: "success",
    response_status: 200,
  });
}

async function verifySelectedWebhookPingDelivery() {
  receivedRequests.length = 0;

  const invoiceWebhook = await createWebhook({
    name: "Invoice Endpoint",
    path: "/invoice",
    events: ["invoice.paid"],
    isActive: true,
  });
  await createWebhook({
    name: "Student Endpoint",
    path: "/student",
    events: ["student.created"],
    isActive: true,
  });

  const pingRes = await pingWebhook(invoiceWebhook.id);

  expect(pingRes.status).toBe(200);
  expect(pingRes.body.data).toMatchObject({
    webhook_id: invoiceWebhook.id,
    event: "invoice.paid",
    status: "success",
    response_status: 200,
  });

  assertInvoicePingReceived(invoiceWebhook);
  await assertSingleSuccessfulDelivery(invoiceWebhook);
}

async function verifyDisabledWebhookPingRejection() {
  const webhook = await createWebhook({
    name: "Disabled Endpoint",
    path: "/disabled",
    events: ["student.created"],
    isActive: false,
  });

  const pingRes = await pingWebhook(webhook.id);

  expect(pingRes.status).toBe(400);
  expect(pingRes.body.message).toBe("Webhook is disabled");

  const deliveryCount = db
    .prepare(
      "SELECT COUNT(*) as count FROM webhook_deliveries WHERE webhook_id = ? AND school_id = ?",
    )
    .get(webhook.id, SCHOOL_ID) as { count: number };
  expect(deliveryCount.count).toBe(0);
}

async function verifyDeliveryPaginationValidation() {
  const webhook = await createWebhook({
    name: "Pagination Endpoint",
    path: "/pagination",
    events: ["student.created"],
    isActive: true,
  });

  const res = await request(app)
    .get(`/api/webhooks/${webhook.id}/deliveries?page=0`)
    .set("Authorization", `Bearer ${token}`);

  expect(res.status).toBe(400);
  expect(res.body.message).toContain("greater than or equal to 1");
}

beforeAll(async () => {
  cleanupSchoolWorkspace(SCHOOL_ID);
  cleanWebhooks();

  const admin = createTestUser({
    role: "admin",
    school_id: SCHOOL_ID,
    email: "webhooks-admin@example.edu",
    name: "Webhooks Admin",
  });
  token = admin.token;
  userId = admin.id;

  server = http.createServer((req, res) => {
    let rawBody = "";
    req.on("data", (chunk: Buffer) => {
      rawBody += chunk.toString("utf-8");
    });
    req.on("end", () => {
      const body = rawBody ? (JSON.parse(rawBody) as ReceivedWebhookBody) : {};
      receivedRequests.push({
        path: req.url ?? "",
        headers: req.headers,
        body,
      });
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end("ok");
    });
  });

  await listen(server);
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Webhook receiver did not bind to a TCP port");
  }
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await close(server);
  cleanWebhooks();
  cleanupSchoolWorkspace(SCHOOL_ID);
});

describe("School admin webhooks", () => {
  it("sends test pings only to the selected webhook and records the delivery", async () => {
    await verifySelectedWebhookPingDelivery();
  });

  it("rejects pinging disabled webhooks without creating a delivery", async () => {
    await verifyDisabledWebhookPingRejection();
  });

  it("validates delivery pagination before reaching SQLite", async () => {
    await verifyDeliveryPaginationValidation();
  });
});
