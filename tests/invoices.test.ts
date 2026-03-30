import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import invoicesRouter from "../backend/routes/invoices";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-invoices-school";
let app: ReturnType<typeof buildApp>;
let adminToken: string;
let teacherToken: string;
let invoiceId: string;

describe("Invoices API", () => {
  beforeAll(() => {
    const admin = createTestUser({ role: "admin", school_id: SCHOOL });
    adminToken = admin.token;

    const teacher = createTestUser({ role: "teacher", school_id: SCHOOL });
    teacherToken = teacher.token;

    app = buildApp({ path: "/api/invoices", router: invoicesRouter });
  });

  afterAll(() => {
    cleanTable("invoices", SCHOOL);
    cleanTable("users", SCHOOL);
  });

  // ── List ───────────────────────────────────────────
  describe("GET /api/invoices", () => {
    it("returns 401 without auth", async () => {
      const res = await request(app).get("/api/invoices");
      expect(res.status).toBe(401);
    });

    it("returns empty list initially", async () => {
      const res = await request(app)
        .get("/api/invoices")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.pagination).toBeDefined();
    });
  });

  // ── Create ─────────────────────────────────────────
  describe("POST /api/invoices", () => {
    it("creates an outgoing invoice as admin", async () => {
      const res = await request(app)
        .post("/api/invoices")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          type: "sent",
          amount: 500.0,
          due_date: "2026-06-30",
          description: "Tuition fee Q2",
          status: "pending",
        });

      expect(res.status).toBe(201);
      expect(res.body.status).toBe("success");
      expect(res.body.data.id).toBeDefined();
      expect(res.body.data.invoice_number).toMatch(/^INV-\d{4}-\d{4}$/);
      invoiceId = res.body.data.id;
    });

    it("creates a received invoice", async () => {
      const res = await request(app)
        .post("/api/invoices")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          type: "received",
          vendor_name: "Textbook Supplier Co.",
          amount: 1200.0,
          due_date: "2026-05-15",
          description: "Science textbooks",
          status: "pending",
        });

      expect(res.status).toBe(201);
      expect(res.body.data.type).toBe("received");
    });

    it("returns 400 on missing amount", async () => {
      const res = await request(app)
        .post("/api/invoices")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          type: "sent",
          due_date: "2026-07-01",
          description: "Missing amount",
        });

      expect(res.status).toBe(400);
    });
  });

  // ── Get by ID ──────────────────────────────────────
  describe("GET /api/invoices/:id", () => {
    it("returns the created invoice", async () => {
      const res = await request(app)
        .get(`/api/invoices/${invoiceId}`)
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(invoiceId);
      expect(res.body.data.amount).toBe(500.0);
      expect(res.body.data.description).toBe("Tuition fee Q2");
    });

    it("returns 404 for unknown id", async () => {
      const res = await request(app)
        .get("/api/invoices/nonexistent-id")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
    });
  });

  // ── Update ─────────────────────────────────────────
  describe("PUT /api/invoices/:id", () => {
    it("marks invoice as paid", async () => {
      const res = await request(app)
        .put(`/api/invoices/${invoiceId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          amount: 500.0,
          due_date: "2026-06-30",
          status: "paid",
          description: "Tuition fee Q2",
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe("paid");
    });
  });

  // ── Filtering ──────────────────────────────────────
  describe("GET /api/invoices (filters)", () => {
    it("filters by type=sent", async () => {
      const res = await request(app)
        .get("/api/invoices?type=sent")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      for (const inv of res.body.data) {
        expect(inv.type).toBe("sent");
      }
    });

    it("filters by status=paid", async () => {
      const res = await request(app)
        .get("/api/invoices?status=paid")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      for (const inv of res.body.data) {
        expect(inv.status).toBe("paid");
      }
    });

    it("school isolation: teacher sees only own school invoices", async () => {
      const res = await request(app)
        .get("/api/invoices")
        .set("Authorization", `Bearer ${teacherToken}`);

      expect(res.status).toBe(200);
      for (const inv of res.body.data) {
        expect(inv.school_id).toBe(SCHOOL);
      }
    });
  });

  // ── Delete ─────────────────────────────────────────
  describe("DELETE /api/invoices/:id", () => {
    it("soft-deletes the invoice", async () => {
      const res = await request(app)
        .delete(`/api/invoices/${invoiceId}`)
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
    });

    it("returns 404 after deletion", async () => {
      const res = await request(app)
        .get(`/api/invoices/${invoiceId}`)
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
    });
  });
});
