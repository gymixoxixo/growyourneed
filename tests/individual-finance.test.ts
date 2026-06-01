import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import individualRouter from "../backend/routes/individual";
import {
  buildApp,
  cleanupSchoolWorkspace,
  createIndividualTestWorkspace,
} from "./helpers";

let app: ReturnType<typeof buildApp>;
let individualToken: string;
let individualAccountId: string;
let otherIndividualToken: string;
let otherIndividualAccountId: string;
let clientId: string;
let invoiceId: string;
let templateId: string;

describe("Individual Finance API", () => {
  beforeAll(() => {
    const individual = createIndividualTestWorkspace();
    const otherIndividual = createIndividualTestWorkspace();
    individualToken = individual.token;
    individualAccountId = individual.individual_account_id;
    otherIndividualToken = otherIndividual.token;
    otherIndividualAccountId = otherIndividual.individual_account_id;
    app = buildApp({ path: "/api/individual", router: individualRouter });
  });

  afterAll(() => {
    cleanupSchoolWorkspace(individualAccountId);
    cleanupSchoolWorkspace(otherIndividualAccountId);
  });

  it("returns 401 without auth for clients list", async () => {
    const res = await request(app).get("/api/individual/finance/clients");
    expect(res.status).toBe(401);
  });

  it("creates a client", async () => {
    const res = await request(app)
      .post("/api/individual/finance/clients")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        name: "ACME Co",
        email: "billing@acme.test",
        phone: "12345",
        billing_address_json: JSON.stringify({
          company: "ACME Co",
          city: "Casablanca",
        }),
      });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe("success");
    expect(res.body.data.id).toBeDefined();
    expect(JSON.parse(res.body.data.billing_address_json)).toEqual({
      company: "ACME Co",
      city: "Casablanca",
    });
    clientId = res.body.data.id;
  });

  it("creates an invoice and adds a line item", async () => {
    const inv = await request(app)
      .post("/api/individual/finance/invoices")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        client_id: clientId,
        total_amount: 0,
        currency: "usd",
        due_date: "2026-05-01T00:00:00.000Z",
        status: "draft",
      });

    expect(inv.status).toBe(201);
    invoiceId = inv.body.data.id;
    expect(inv.body.data.client_id).toBe(clientId);
    expect(inv.body.data.currency).toBe("USD");
    expect(inv.body.data.due_date).toContain("2026-05-01");
    expect(inv.body.data.status).toBe("draft");

    const li = await request(app)
      .post(`/api/individual/finance/invoices/${invoiceId}/line-items`)
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        description: "Consulting",
        quantity: 2,
        unit_amount: 150,
        tax_amount: 0,
      });

    expect(li.status).toBe(201);
    expect(li.body.data.id).toBeDefined();

    const detail = await request(app)
      .get(`/api/individual/finance/invoices/${invoiceId}`)
      .set("Authorization", `Bearer ${individualToken}`);

    expect(detail.status).toBe(200);
    expect(Array.isArray(detail.body.data.line_items)).toBe(true);
    expect(detail.body.data.total_amount).toBeGreaterThan(0);
    expect(detail.body.data.client_id).toBe(clientId);
  });

  it("creates and updates a finance template, then links it to invoice metadata", async () => {
    const template = await request(app)
      .post("/api/individual/finance/templates")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        name: "Default invoice follow-up",
        subject: "Invoice {{invoice_number}}",
        body_html: "Hello {{client_name}}, here is your invoice.",
        template_json: JSON.stringify({
          placeholders: ["client_name", "invoice_number", "due_date"],
        }),
      });

    expect(template.status).toBe(201);
    expect(template.body.data.name).toBe("Default invoice follow-up");
    templateId = template.body.data.id;

    const updatedTemplate = await request(app)
      .patch(`/api/individual/finance/templates/${templateId}`)
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        subject: "Updated {{invoice_number}} subject",
      });

    expect(updatedTemplate.status).toBe(200);
    expect(updatedTemplate.body.data.subject).toContain("Updated");

    const invoicePatch = await request(app)
      .patch(`/api/individual/finance/invoices/${invoiceId}`)
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        metadata_json: JSON.stringify({
          template_id: templateId,
          note: "Thank you for your business.",
        }),
      });

    expect(invoicePatch.status).toBe(200);
    expect(invoicePatch.body.data.template.id).toBe(templateId);
    expect(JSON.parse(invoicePatch.body.data.metadata_json)).toEqual({
      template_id: templateId,
      note: "Thank you for your business.",
    });
  });

  it("records delivery attempts and payment ledger entries on invoices", async () => {
    const send = await request(app)
      .post(`/api/individual/finance/invoices/${invoiceId}/send`)
      .set("Authorization", `Bearer ${individualToken}`)
      .send({});

    expect(send.status).toBe(200);
    expect(send.body.status).toBe("success");
    expect(send.body.data.delivery.status).toBe("recorded");
    expect(send.body.data.invoice.status).toBe("sent");

    const payment = await request(app)
      .post(`/api/individual/finance/invoices/${invoiceId}/payments`)
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        amount: 100,
        payment_date: "2026-05-02T00:00:00.000Z",
        reference: "bank-transfer-1",
      });

    expect(payment.status).toBe(201);
    expect(payment.body.data.payment.entry_type).toBe("payment");
    expect(payment.body.data.invoice.paid_amount).toBe(100);
    expect(payment.body.data.invoice.balance_due).toBeGreaterThan(0);

    const settle = await request(app)
      .post(`/api/individual/finance/invoices/${invoiceId}/mark-paid`)
      .set("Authorization", `Bearer ${individualToken}`);

    expect(settle.status).toBe(200);
    expect(settle.body.data.invoice.status).toBe("paid");
    expect(settle.body.data.invoice.balance_due).toBe(0);
    expect(settle.body.data.invoice.payments.length).toBeGreaterThanOrEqual(2);
    expect(settle.body.data.invoice.deliveries.length).toBeGreaterThanOrEqual(1);
  });

  it("returns 400 on invalid client create", async () => {
    const res = await request(app)
      .post("/api/individual/finance/clients")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({ email: "no-name@x.test" });

    expect(res.status).toBe(400);
  });

  it("previews and commits a CSV import for clients", async () => {
    const csv = [
      "name,email,phone,company,address,city,country",
      "Import Client One,import-one@example.com,+1 555 0110,North Studio,44 Atlas Street,Casablanca,Morocco",
      "Import Client Two,import-two@example.com,+1 555 0111,Mira Labs,12 Palm Avenue,Rabat,Morocco",
    ].join("\n");

    const preview = await request(app)
      .post("/api/individual/finance/import/clients/preview")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        csv,
        delimiter: ",",
        mode: "skip_existing",
      });

    expect(preview.status).toBe(200);
    expect(preview.body.data.summary.total_rows).toBe(2);
    expect(preview.body.data.summary.create_rows).toBe(2);
    expect(preview.body.data.rows).toHaveLength(2);

    const commit = await request(app)
      .post("/api/individual/finance/import/clients/commit")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        csv,
        delimiter: ",",
        mode: "skip_existing",
      });

    expect(commit.status).toBe(200);
    expect(commit.body.data.imported).toBe(2);
    expect(commit.body.data.updated).toBe(0);
    expect(commit.body.data.skipped).toBe(0);

    const upsert = await request(app)
      .post("/api/individual/finance/import/clients/commit")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        csv: [
          "name,email,phone,company,address,city,country",
          "Import Client One Updated,import-one@example.com,+1 555 0999,North Studio,44 Atlas Street,Casablanca,Morocco",
        ].join("\n"),
        delimiter: ",",
        mode: "upsert",
      });

    expect(upsert.status).toBe(200);
    expect(upsert.body.data.updated).toBe(1);

    const history = await request(app)
      .get("/api/individual/finance/import/clients/history")
      .set("Authorization", `Bearer ${individualToken}`);

    expect(history.status).toBe(200);
    expect(Array.isArray(history.body.data)).toBe(true);
    expect(history.body.data[0].mode).toBeDefined();
  });

  it("returns paginated client and invoice lists with filters and summaries", async () => {
    const clientList = await request(app)
      .get("/api/individual/finance/clients")
      .query({
        search: "acme",
        page: 1,
        limit: 1,
        sortBy: "name",
        sortDir: "asc",
      })
      .set("Authorization", `Bearer ${individualToken}`);

    expect(clientList.status).toBe(200);
    expect(clientList.body.status).toBe("success");
    expect(Array.isArray(clientList.body.data)).toBe(true);
    expect(clientList.body.data).toHaveLength(1);
    expect(clientList.body.pagination.page).toBe(1);
    expect(clientList.body.pagination.limit).toBe(1);
    expect(clientList.body.pagination.total).toBeGreaterThanOrEqual(1);
    expect(clientList.body.summary.total_clients).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(clientList.body.spotlight)).toBe(true);

    const uninvoicedClients = await request(app)
      .get("/api/individual/finance/clients")
      .query({
        view: "uninvoiced",
        page: 1,
        limit: 10,
      })
      .set("Authorization", `Bearer ${individualToken}`);

    expect(uninvoicedClients.status).toBe(200);
    expect(
      uninvoicedClients.body.data.every(
        (client: { invoice_count: number }) => client.invoice_count === 0,
      ),
    ).toBe(true);

    const invoiceList = await request(app)
      .get("/api/individual/finance/invoices")
      .query({
        client_id: clientId,
        status: "paid",
        page: 1,
        limit: 5,
      })
      .set("Authorization", `Bearer ${individualToken}`);

    expect(invoiceList.status).toBe(200);
    expect(invoiceList.body.status).toBe("success");
    expect(Array.isArray(invoiceList.body.data)).toBe(true);
    expect(invoiceList.body.pagination.total).toBeGreaterThanOrEqual(1);
    expect(invoiceList.body.summary.total).toBeGreaterThanOrEqual(1);
    expect(invoiceList.body.summary.paid).toBeGreaterThanOrEqual(1);
    expect(
      invoiceList.body.data.some((invoice: { id: string }) => invoice.id === invoiceId),
    ).toBe(true);
    expect(
      invoiceList.body.data.every(
        (invoice: { client_id: string | null }) => invoice.client_id === clientId,
      ),
    ).toBe(true);
  });

  it("returns finance reports with summary data and recent invoices", async () => {
    const res = await request(app)
      .get("/api/individual/finance/reports")
      .set("Authorization", `Bearer ${individualToken}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(res.body.data.summary.client_count).toBeGreaterThanOrEqual(3);
    expect(res.body.data.summary.invoice_count).toBeGreaterThanOrEqual(1);
    expect(res.body.data.summary.template_count).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(res.body.data.status_breakdown)).toBe(true);
    expect(Array.isArray(res.body.data.monthly_trend)).toBe(true);
    expect(Array.isArray(res.body.data.top_clients)).toBe(true);
    expect(Array.isArray(res.body.data.recent_invoices)).toBe(true);
    expect(
      res.body.data.recent_invoices.some(
        (invoice: { id: string }) => invoice.id === invoiceId,
      ),
    ).toBe(true);

    const filtered = await request(app)
      .get("/api/individual/finance/reports")
      .query({
        client_id: clientId,
        status: "paid",
      })
      .set("Authorization", `Bearer ${individualToken}`);

    expect(filtered.status).toBe(200);
    expect(filtered.body.data.summary.paid_invoice_count).toBeGreaterThanOrEqual(1);

    const exportResponse = await request(app)
      .get("/api/individual/finance/reports/export")
      .query({
        client_id: clientId,
      })
      .set("Authorization", `Bearer ${individualToken}`);

    expect(exportResponse.status).toBe(200);
    expect(exportResponse.headers["content-type"]).toContain("text/csv");
    expect(String(exportResponse.text)).toContain("invoice_number");
  });

  it("prevents one individual from invoicing another individual's client or reading their invoice", async () => {
    const foreignInvoiceCreate = await request(app)
      .post("/api/individual/finance/invoices")
      .set("Authorization", `Bearer ${otherIndividualToken}`)
      .send({
        client_id: clientId,
        total_amount: 50,
        currency: "USD",
      });

    expect(foreignInvoiceCreate.status).toBe(404);

    const foreignInvoiceRead = await request(app)
      .get(`/api/individual/finance/invoices/${invoiceId}`)
      .set("Authorization", `Bearer ${otherIndividualToken}`);

    expect(foreignInvoiceRead.status).toBe(404);
  });

  it("prevents one individual from accessing another individual's templates", async () => {
    const foreignTemplateRead = await request(app)
      .patch(`/api/individual/finance/templates/${templateId}`)
      .set("Authorization", `Bearer ${otherIndividualToken}`)
      .send({ name: "Nope" });

    expect(foreignTemplateRead.status).toBe(404);
  });
});
