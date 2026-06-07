import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { v4 as uuidv4 } from "uuid";
import db from "../backend/db";
import individualRouter from "../backend/routes/individual";
import {
  individualFinanceImportCsvMaxLength,
  individualFinanceImportSourceNameMaxLength,
} from "../shared/individual";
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

type FinanceTemplateListItem = {
  id: string;
  config: {
    placeholders: string[];
    tone?: string;
    reply_to?: string | null;
  };
};

type FinanceTemplatePreviewResponse = {
  recipient_email: string;
  subject: string;
  body_html: string;
  text: string;
  template_id: string | null;
  context: {
    source: "selected_invoice" | "latest_invoice" | "account_only";
    invoice_id: string | null;
    client_id: string | null;
    client_name: string | null;
    recipient_email: string | null;
  };
};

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

  it("deletes clients with tenant isolation and preserves invoice history", async () => {
    const client = await request(app)
      .post("/api/individual/finance/clients")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        name: "Delete Me LLC",
        email: "delete-me@example.test",
      });

    expect(client.status).toBe(201);
    const scopedClientId = client.body.data.id as string;

    const invoice = await request(app)
      .post("/api/individual/finance/invoices")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        client_id: scopedClientId,
        currency: "USD",
        status: "draft",
      });

    expect(invoice.status).toBe(201);
    const scopedInvoiceId = invoice.body.data.id as string;

    const crossAccountDelete = await request(app)
      .delete(`/api/individual/finance/clients/${scopedClientId}`)
      .set("Authorization", `Bearer ${otherIndividualToken}`);

    expect(crossAccountDelete.status).toBe(404);

    const deleteClient = await request(app)
      .delete(`/api/individual/finance/clients/${scopedClientId}`)
      .set("Authorization", `Bearer ${individualToken}`);

    expect(deleteClient.status).toBe(204);

    const deletedClient = await request(app)
      .get(`/api/individual/finance/clients/${scopedClientId}`)
      .set("Authorization", `Bearer ${individualToken}`);

    expect(deletedClient.status).toBe(404);

    const preservedInvoice = await request(app)
      .get(`/api/individual/finance/invoices/${scopedInvoiceId}`)
      .set("Authorization", `Bearer ${individualToken}`);

    expect(preservedInvoice.status).toBe(200);
    expect(preservedInvoice.body.data.id).toBe(scopedInvoiceId);
    expect(preservedInvoice.body.data.client_id).toBeNull();
    expect(preservedInvoice.body.data.client).toBeNull();

    const deleteAgain = await request(app)
      .delete(`/api/individual/finance/clients/${scopedClientId}`)
      .set("Authorization", `Bearer ${individualToken}`);

    expect(deleteAgain.status).toBe(404);
  });

  it("validates and scopes invoice line item updates and deletes", async () => {
    const invoice = await request(app)
      .post("/api/individual/finance/invoices")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        client_id: clientId,
        currency: "USD",
        due_date: "2026-06-01T00:00:00.000Z",
        status: "draft",
      });

    expect(invoice.status).toBe(201);
    const scopedInvoiceId = invoice.body.data.id as string;

    const lineItem = await request(app)
      .post(`/api/individual/finance/invoices/${scopedInvoiceId}/line-items`)
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        description: "Scope check",
        quantity: 1,
        unit_amount: 75,
        tax_amount: 0,
      });

    expect(lineItem.status).toBe(201);
    const scopedLineItemId = lineItem.body.data.id as string;

    const emptyUpdate = await request(app)
      .patch(
        `/api/individual/finance/invoices/${scopedInvoiceId}/line-items/${scopedLineItemId}`,
      )
      .set("Authorization", `Bearer ${individualToken}`)
      .send({});

    expect(emptyUpdate.status).toBe(400);
    expect(emptyUpdate.body.message).toContain(
      "At least one line item field is required",
    );

    const invalidDelete = await request(app)
      .delete(
        `/api/individual/finance/invoices/${scopedInvoiceId}/line-items/not-a-uuid`,
      )
      .set("Authorization", `Bearer ${individualToken}`);

    expect(invalidDelete.status).toBe(400);
    expect(invalidDelete.body.message).toContain("Invalid line item ID");

    const missingDelete = await request(app)
      .delete(
        `/api/individual/finance/invoices/${scopedInvoiceId}/line-items/${uuidv4()}`,
      )
      .set("Authorization", `Bearer ${individualToken}`);

    expect(missingDelete.status).toBe(404);
    expect(missingDelete.body.message).toContain("Line item not found");

    const crossAccountUpdate = await request(app)
      .patch(
        `/api/individual/finance/invoices/${scopedInvoiceId}/line-items/${scopedLineItemId}`,
      )
      .set("Authorization", `Bearer ${otherIndividualToken}`)
      .send({ description: "Cross-account mutation" });

    expect(crossAccountUpdate.status).toBe(404);

    const update = await request(app)
      .patch(
        `/api/individual/finance/invoices/${scopedInvoiceId}/line-items/${scopedLineItemId}`,
      )
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        description: "Updated scope check",
        quantity: 3,
        unit_amount: 40,
        tax_amount: 5,
      });

    expect(update.status).toBe(200);
    expect(update.body.data.description).toBe("Updated scope check");
    expect(update.body.data.line_total).toBe(125);

    const deleteRes = await request(app)
      .delete(
        `/api/individual/finance/invoices/${scopedInvoiceId}/line-items/${scopedLineItemId}`,
      )
      .set("Authorization", `Bearer ${individualToken}`);

    expect(deleteRes.status).toBe(204);

    const deleteAgain = await request(app)
      .delete(
        `/api/individual/finance/invoices/${scopedInvoiceId}/line-items/${scopedLineItemId}`,
      )
      .set("Authorization", `Bearer ${individualToken}`);

    expect(deleteAgain.status).toBe(404);

    const detail = await request(app)
      .get(`/api/individual/finance/invoices/${scopedInvoiceId}`)
      .set("Authorization", `Bearer ${individualToken}`);

    expect(detail.status).toBe(200);
    expect(detail.body.data.line_items).toHaveLength(0);
    expect(detail.body.data.total_amount).toBe(0);
  });

  it("updates and deletes invoice payment ledger entries with scoped recalculation", async () => {
    const invoice = await request(app)
      .post("/api/individual/finance/invoices")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        client_id: clientId,
        total_amount: 200,
        currency: "USD",
        status: "sent",
      });

    expect(invoice.status).toBe(201);
    const scopedInvoiceId = invoice.body.data.id as string;

    const payment = await request(app)
      .post(`/api/individual/finance/invoices/${scopedInvoiceId}/payments`)
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        amount: 150,
        payment_date: "2026-05-05T00:00:00.000Z",
        reference: "original-payment",
      });

    expect(payment.status).toBe(201);
    const paymentId = payment.body.data.payment.id as string;
    expect(payment.body.data.invoice.paid_amount).toBe(150);
    expect(payment.body.data.invoice.balance_due).toBe(50);

    const emptyPatch = await request(app)
      .patch(
        `/api/individual/finance/invoices/${scopedInvoiceId}/payments/${paymentId}`,
      )
      .set("Authorization", `Bearer ${individualToken}`)
      .send({});

    expect(emptyPatch.status).toBe(400);
    expect(emptyPatch.body.message).toContain(
      "At least one payment field is required",
    );

    const invalidPatch = await request(app)
      .patch(
        `/api/individual/finance/invoices/${scopedInvoiceId}/payments/not-a-uuid`,
      )
      .set("Authorization", `Bearer ${individualToken}`)
      .send({ amount: 120 });

    expect(invalidPatch.status).toBe(400);
    expect(invalidPatch.body.message).toContain("Invalid payment ID");

    const crossAccountPatch = await request(app)
      .patch(
        `/api/individual/finance/invoices/${scopedInvoiceId}/payments/${paymentId}`,
      )
      .set("Authorization", `Bearer ${otherIndividualToken}`)
      .send({ amount: 120 });

    expect(crossAccountPatch.status).toBe(404);

    const impossibleRefundPatch = await request(app)
      .patch(
        `/api/individual/finance/invoices/${scopedInvoiceId}/payments/${paymentId}`,
      )
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        entry_type: "refund",
        amount: 25,
      });

    expect(impossibleRefundPatch.status).toBe(400);
    expect(impossibleRefundPatch.body.message).toContain(
      "Refund amount cannot exceed the collected amount",
    );

    const updatedPayment = await request(app)
      .patch(
        `/api/individual/finance/invoices/${scopedInvoiceId}/payments/${paymentId}`,
      )
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        amount: 120,
        payment_date: "2026-05-06T00:00:00.000Z",
        reference: "corrected-payment",
        note: "Adjusted after reconciliation",
      });

    expect(updatedPayment.status).toBe(200);
    expect(updatedPayment.body.data.payment.amount).toBe(120);
    expect(updatedPayment.body.data.payment.reference).toBe("corrected-payment");
    expect(updatedPayment.body.data.invoice.paid_amount).toBe(120);
    expect(updatedPayment.body.data.invoice.balance_due).toBe(80);

    const refund = await request(app)
      .post(`/api/individual/finance/invoices/${scopedInvoiceId}/payments`)
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        amount: 80,
        payment_date: "2026-05-07T00:00:00.000Z",
        reference: "second-payment",
      });

    expect(refund.status).toBe(201);
    const refundId = refund.body.data.payment.id as string;

    const convertedRefund = await request(app)
      .patch(
        `/api/individual/finance/invoices/${scopedInvoiceId}/payments/${refundId}`,
      )
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        entry_type: "refund",
        amount: 40,
        reference: "refund-adjustment",
      });

    expect(convertedRefund.status).toBe(200);
    expect(convertedRefund.body.data.payment.entry_type).toBe("refund");
    expect(convertedRefund.body.data.invoice.paid_amount).toBe(80);
    expect(convertedRefund.body.data.invoice.balance_due).toBe(120);

    const invalidDelete = await request(app)
      .delete(
        `/api/individual/finance/invoices/${scopedInvoiceId}/payments/not-a-uuid`,
      )
      .set("Authorization", `Bearer ${individualToken}`);

    expect(invalidDelete.status).toBe(400);
    expect(invalidDelete.body.message).toContain("Invalid payment ID");

    const crossAccountDelete = await request(app)
      .delete(
        `/api/individual/finance/invoices/${scopedInvoiceId}/payments/${refundId}`,
      )
      .set("Authorization", `Bearer ${otherIndividualToken}`);

    expect(crossAccountDelete.status).toBe(404);

    const deleteRefund = await request(app)
      .delete(
        `/api/individual/finance/invoices/${scopedInvoiceId}/payments/${refundId}`,
      )
      .set("Authorization", `Bearer ${individualToken}`);

    expect(deleteRefund.status).toBe(200);
    expect(deleteRefund.body.status).toBe("success");
    expect(deleteRefund.body.data.invoice.paid_amount).toBe(120);
    expect(deleteRefund.body.data.invoice.balance_due).toBe(80);
    expect(deleteRefund.body.data.invoice.payments).toHaveLength(1);

    const deleteAgain = await request(app)
      .delete(
        `/api/individual/finance/invoices/${scopedInvoiceId}/payments/${refundId}`,
      )
      .set("Authorization", `Bearer ${individualToken}`);

    expect(deleteAgain.status).toBe(404);

    const storedPayment = db
      .prepare(
        `SELECT amount, reference
         FROM finance_invoice_payments
         WHERE id = ? AND invoice_id = ? AND individual_account_id = ?`,
      )
      .get(paymentId, scopedInvoiceId, individualAccountId) as
      | { amount: number; reference: string | null }
      | undefined;

    expect(storedPayment).toEqual({
      amount: 120,
      reference: "corrected-payment",
    });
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

    const templates = await request(app)
      .get("/api/individual/finance/templates")
      .set("Authorization", `Bearer ${individualToken}`);

    expect(templates.status).toBe(200);
    expect(templates.body.status).toBe("success");
    const listedTemplates = templates.body.data as FinanceTemplateListItem[];
    const listedTemplate = listedTemplates.find(
      (entry) => entry.id === templateId,
    );
    expect(listedTemplate?.config.placeholders).toEqual([
      "client_name",
      "invoice_number",
      "due_date",
    ]);
    expect(listedTemplate?.config.tone).toBe("professional");

    const invalidTemplate = await request(app)
      .patch(`/api/individual/finance/templates/${templateId}`)
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        config: {
          reply_to: "not-an-email",
        },
      });

    expect(invalidTemplate.status).toBe(400);
    expect(invalidTemplate.body.message).toContain("Invalid reply-to email");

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

  it("renders finance template previews with real backend merge context", async () => {
    const selectedPreview = await request(app)
      .post("/api/individual/finance/templates/preview")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        template_id: templateId,
        invoice_id: invoiceId,
        subject: "Preview {{invoice_number}} for {{client_name}}",
        body_html:
          "Hello {{client_name}},\nBalance due: {{balance_due}}\n{{note}}",
        config: {
          payment_instructions: "Pay by bank transfer.",
          footer_note: "Thank you.",
        },
      });

    expect(selectedPreview.status).toBe(200);
    expect(selectedPreview.body.status).toBe("success");
    const selectedData =
      selectedPreview.body.data as FinanceTemplatePreviewResponse;
    expect(selectedData.template_id).toBe(templateId);
    expect(selectedData.recipient_email).toBe("billing@acme.test");
    expect(selectedData.subject).toContain("ACME Co");
    expect(selectedData.subject).not.toContain("{{");
    expect(selectedData.text).toContain("ACME Co");
    expect(selectedData.text).toContain("Thank you for your business.");
    expect(selectedData.text).toContain("Pay by bank transfer.");
    expect(selectedData.text).toContain("Thank you.");
    expect(selectedData.text).not.toContain("{{");
    expect(selectedData.body_html).not.toContain("<script");
    expect(selectedData.context).toEqual(
      expect.objectContaining({
        source: "selected_invoice",
        invoice_id: invoiceId,
        client_id: clientId,
        client_name: "ACME Co",
        recipient_email: "billing@acme.test",
      }),
    );

    const latestPreview = await request(app)
      .post("/api/individual/finance/templates/preview")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        subject: "Latest {{invoice_number}}",
        body_html: "{{client_name}}",
      });

    expect(latestPreview.status).toBe(200);
    const latestData =
      latestPreview.body.data as FinanceTemplatePreviewResponse;
    expect(latestData.context.source).toBe("latest_invoice");
    expect(latestData.context.invoice_id).toBeTruthy();
    expect(latestData.text).toContain("ACME Co");
    expect(latestData.text).not.toContain("{{");

    const accountOnlyPreview = await request(app)
      .post("/api/individual/finance/templates/preview")
      .set("Authorization", `Bearer ${otherIndividualToken}`)
      .send({
        subject: "Account {{account_name}}",
        body_html: "Billing {{billing_email}}",
      });

    expect(accountOnlyPreview.status).toBe(200);
    const accountOnlyData =
      accountOnlyPreview.body.data as FinanceTemplatePreviewResponse;
    expect(accountOnlyData.context.source).toBe("account_only");
    expect(accountOnlyData.context.invoice_id).toBeNull();
    expect(accountOnlyData.context.client_id).toBeNull();
    expect(accountOnlyData.subject).not.toContain("{{");
    expect(accountOnlyData.text).not.toContain("{{");

    const invalidInvoiceId = await request(app)
      .post("/api/individual/finance/templates/preview")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({ invoice_id: "not-a-uuid" });

    expect(invalidInvoiceId.status).toBe(400);
    expect(invalidInvoiceId.body.message).toContain("Invalid invoice ID");

    const crossAccountInvoice = await request(app)
      .post("/api/individual/finance/templates/preview")
      .set("Authorization", `Bearer ${otherIndividualToken}`)
      .send({ invoice_id: invoiceId });

    expect(crossAccountInvoice.status).toBe(404);

    const crossAccountTemplate = await request(app)
      .post("/api/individual/finance/templates/preview")
      .set("Authorization", `Bearer ${otherIndividualToken}`)
      .send({ template_id: templateId });

    expect(crossAccountTemplate.status).toBe(404);
  });

  it("validates finance action IDs and preserves tenant isolation", async () => {
    const invalidClientDetail = await request(app)
      .get("/api/individual/finance/clients/not-a-uuid")
      .set("Authorization", `Bearer ${individualToken}`);
    expect(invalidClientDetail.status).toBe(400);
    expect(invalidClientDetail.body.message).toContain("Invalid client ID");

    const invalidClientUpdate = await request(app)
      .patch("/api/individual/finance/clients/not-a-uuid")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({ name: "Invalid client route" });
    expect(invalidClientUpdate.status).toBe(400);
    expect(invalidClientUpdate.body.message).toContain("Invalid client ID");

    const invalidClientDelete = await request(app)
      .delete("/api/individual/finance/clients/not-a-uuid")
      .set("Authorization", `Bearer ${individualToken}`);
    expect(invalidClientDelete.status).toBe(400);
    expect(invalidClientDelete.body.message).toContain("Invalid client ID");

    const emptyClientUpdate = await request(app)
      .patch(`/api/individual/finance/clients/${clientId}`)
      .set("Authorization", `Bearer ${individualToken}`)
      .send({});
    expect(emptyClientUpdate.status).toBe(400);
    expect(emptyClientUpdate.body.message).toContain(
      "At least one client field is required",
    );

    const crossAccountClient = await request(app)
      .get(`/api/individual/finance/clients/${clientId}`)
      .set("Authorization", `Bearer ${otherIndividualToken}`);
    expect(crossAccountClient.status).toBe(404);

    const invalidInvoiceClient = await request(app)
      .post("/api/individual/finance/invoices")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        client_id: "not-a-uuid",
        currency: "USD",
      });
    expect(invalidInvoiceClient.status).toBe(400);
    expect(invalidInvoiceClient.body.message).toContain("Invalid client ID");

    const invalidInvoiceDetail = await request(app)
      .get("/api/individual/finance/invoices/not-a-uuid")
      .set("Authorization", `Bearer ${individualToken}`);
    expect(invalidInvoiceDetail.status).toBe(400);
    expect(invalidInvoiceDetail.body.message).toContain("Invalid invoice ID");

    const invalidInvoiceUpdate = await request(app)
      .patch("/api/individual/finance/invoices/not-a-uuid")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({ status: "sent" });
    expect(invalidInvoiceUpdate.status).toBe(400);
    expect(invalidInvoiceUpdate.body.message).toContain("Invalid invoice ID");

    const emptyInvoiceUpdate = await request(app)
      .patch(`/api/individual/finance/invoices/${invoiceId}`)
      .set("Authorization", `Bearer ${individualToken}`)
      .send({});
    expect(emptyInvoiceUpdate.status).toBe(400);
    expect(emptyInvoiceUpdate.body.message).toContain(
      "At least one invoice field is required",
    );

    const invalidInvoiceDelete = await request(app)
      .delete("/api/individual/finance/invoices/not-a-uuid")
      .set("Authorization", `Bearer ${individualToken}`);
    expect(invalidInvoiceDelete.status).toBe(400);
    expect(invalidInvoiceDelete.body.message).toContain("Invalid invoice ID");

    const invalidSendInvoice = await request(app)
      .post("/api/individual/finance/invoices/not-a-uuid/send")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({});
    expect(invalidSendInvoice.status).toBe(400);
    expect(invalidSendInvoice.body.message).toContain("Invalid invoice ID");

    const invalidSendTemplate = await request(app)
      .post(`/api/individual/finance/invoices/${invoiceId}/send`)
      .set("Authorization", `Bearer ${individualToken}`)
      .send({ template_id: "not-a-uuid" });
    expect(invalidSendTemplate.status).toBe(400);
    expect(invalidSendTemplate.body.message).toContain("Invalid template ID");

    const invalidMarkPaid = await request(app)
      .post("/api/individual/finance/invoices/not-a-uuid/mark-paid")
      .set("Authorization", `Bearer ${individualToken}`);
    expect(invalidMarkPaid.status).toBe(400);
    expect(invalidMarkPaid.body.message).toContain("Invalid invoice ID");

    const invalidPaymentInvoice = await request(app)
      .post("/api/individual/finance/invoices/not-a-uuid/payments")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({ amount: 10 });
    expect(invalidPaymentInvoice.status).toBe(400);
    expect(invalidPaymentInvoice.body.message).toContain("Invalid invoice ID");

    const crossAccountInvoice = await request(app)
      .get(`/api/individual/finance/invoices/${invoiceId}`)
      .set("Authorization", `Bearer ${otherIndividualToken}`);
    expect(crossAccountInvoice.status).toBe(404);

    const invalidTemplateUpdate = await request(app)
      .patch("/api/individual/finance/templates/not-a-uuid")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({ subject: "Invalid template route" });
    expect(invalidTemplateUpdate.status).toBe(400);
    expect(invalidTemplateUpdate.body.message).toContain("Invalid template ID");

    const emptyTemplateUpdate = await request(app)
      .patch(`/api/individual/finance/templates/${templateId}`)
      .set("Authorization", `Bearer ${individualToken}`)
      .send({});
    expect(emptyTemplateUpdate.status).toBe(400);
    expect(emptyTemplateUpdate.body.message).toContain(
      "At least one template field is required",
    );

    const invalidTemplateDelete = await request(app)
      .delete("/api/individual/finance/templates/not-a-uuid")
      .set("Authorization", `Bearer ${individualToken}`);
    expect(invalidTemplateDelete.status).toBe(400);
    expect(invalidTemplateDelete.body.message).toContain("Invalid template ID");

    const crossAccountTemplate = await request(app)
      .patch(`/api/individual/finance/templates/${templateId}`)
      .set("Authorization", `Bearer ${otherIndividualToken}`)
      .send({ subject: "Cross-account template" });
    expect(crossAccountTemplate.status).toBe(404);
  });

  it("blocks delivery attempts for paid and cancelled invoices", async () => {
    const paidInvoice = await request(app)
      .post("/api/individual/finance/invoices")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        client_id: clientId,
        total_amount: 50,
        currency: "USD",
        status: "paid",
      });

    expect(paidInvoice.status).toBe(201);
    const paidInvoiceId = paidInvoice.body.data.id as string;

    const paidSend = await request(app)
      .post(`/api/individual/finance/invoices/${paidInvoiceId}/send`)
      .set("Authorization", `Bearer ${individualToken}`)
      .send({});

    expect(paidSend.status).toBe(400);
    expect(paidSend.body.message).toContain("Paid invoices cannot be sent");

    const paidDetail = await request(app)
      .get(`/api/individual/finance/invoices/${paidInvoiceId}`)
      .set("Authorization", `Bearer ${individualToken}`);

    expect(paidDetail.status).toBe(200);
    expect(paidDetail.body.data.status).toBe("paid");
    expect(paidDetail.body.data.deliveries).toHaveLength(0);

    const cancelledInvoice = await request(app)
      .post("/api/individual/finance/invoices")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        client_id: clientId,
        total_amount: 75,
        currency: "USD",
        status: "cancelled",
      });

    expect(cancelledInvoice.status).toBe(201);
    const cancelledInvoiceId = cancelledInvoice.body.data.id as string;

    const cancelledSend = await request(app)
      .post(`/api/individual/finance/invoices/${cancelledInvoiceId}/send`)
      .set("Authorization", `Bearer ${individualToken}`)
      .send({});

    expect(cancelledSend.status).toBe(400);
    expect(cancelledSend.body.message).toContain(
      "Cancelled invoices cannot be sent",
    );

    const cancelledDetail = await request(app)
      .get(`/api/individual/finance/invoices/${cancelledInvoiceId}`)
      .set("Authorization", `Bearer ${individualToken}`);

    expect(cancelledDetail.status).toBe(200);
    expect(cancelledDetail.body.data.status).toBe("cancelled");
    expect(cancelledDetail.body.data.deliveries).toHaveLength(0);
  });

  it("records delivery attempts and payment ledger entries on invoices", async () => {
    const overrideTemplate = await request(app)
      .post("/api/individual/finance/templates")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        name: "Send override template",
        subject: "Override {{invoice_number}}",
        body_html: "Override delivery for {{client_name}}.",
      });

    expect(overrideTemplate.status).toBe(201);
    const overrideTemplateId = overrideTemplate.body.data.id as string;

    const send = await request(app)
      .post(`/api/individual/finance/invoices/${invoiceId}/send`)
      .set("Authorization", `Bearer ${individualToken}`)
      .send({ template_id: overrideTemplateId });

    expect(send.status).toBe(200);
    expect(send.body.status).toBe("success");
    expect(send.body.data.delivery.status).toBe("recorded");
    expect(send.body.data.delivery.template_id).toBe(overrideTemplateId);
    expect(send.body.data.delivery.subject).toContain("Override");
    expect(send.body.data.invoice.status).toBe("sent");

    const noTemplateInvoice = await request(app)
      .post("/api/individual/finance/invoices")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        client_id: clientId,
        total_amount: 35,
        currency: "USD",
        status: "draft",
        metadata_json: JSON.stringify({
          template_id: overrideTemplateId,
          note: "This metadata template should be bypassed.",
        }),
      });

    expect(noTemplateInvoice.status).toBe(201);
    const noTemplateInvoiceId = noTemplateInvoice.body.data.id as string;

    const sendWithoutTemplate = await request(app)
      .post(`/api/individual/finance/invoices/${noTemplateInvoiceId}/send`)
      .set("Authorization", `Bearer ${individualToken}`)
      .send({ template_id: null });

    expect(sendWithoutTemplate.status).toBe(200);
    expect(sendWithoutTemplate.body.data.delivery.template_id).toBeNull();
    expect(sendWithoutTemplate.body.data.delivery.subject).not.toContain(
      "Override",
    );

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

    const invalidEmail = await request(app)
      .post("/api/individual/finance/clients")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        name: "Invalid Email Client",
        email: "not-an-email",
      });

    expect(invalidEmail.status).toBe(400);
    expect(invalidEmail.body.message).toContain("Invalid email address");

    const invalidListQuery = await request(app)
      .get("/api/individual/finance/clients")
      .query({ limit: 101 })
      .set("Authorization", `Bearer ${individualToken}`);

    expect(invalidListQuery.status).toBe(400);
    expect(invalidListQuery.body.message).toContain(
      "Number must be less than or equal to 100",
    );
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

    const invalidHistory = await request(app)
      .get("/api/individual/finance/import/clients/history")
      .query({ limit: 51 })
      .set("Authorization", `Bearer ${individualToken}`);

    expect(invalidHistory.status).toBe(400);
    expect(invalidHistory.body.message).toContain(
      "Number must be less than or equal to 50",
    );

    const whitespaceOnlyPreview = await request(app)
      .post("/api/individual/finance/import/clients/preview")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        csv: " \n\t ",
        delimiter: ",",
        mode: "skip_existing",
      });

    expect(whitespaceOnlyPreview.status).toBe(400);
    expect(whitespaceOnlyPreview.body.message).toContain(
      "CSV content is required",
    );

    const whitespaceOnlyCommit = await request(app)
      .post("/api/individual/finance/import/clients/commit")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        csv: " \n\t ",
        delimiter: ",",
        mode: "skip_existing",
      });

    expect(whitespaceOnlyCommit.status).toBe(400);
    expect(whitespaceOnlyCommit.body.message).toContain(
      "CSV content is required",
    );

    const tooLargePreview = await request(app)
      .post("/api/individual/finance/import/clients/preview")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        csv: "a".repeat(individualFinanceImportCsvMaxLength + 1),
        delimiter: ",",
        mode: "skip_existing",
      });

    expect(tooLargePreview.status).toBe(400);
    expect(tooLargePreview.body.message).toContain(
      `CSV content must be ${individualFinanceImportCsvMaxLength} characters or fewer`,
    );

    const tooLongSourceName = await request(app)
      .post("/api/individual/finance/import/clients/preview")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        csv: "name,email\nSource Name Test,source-name@example.com",
        delimiter: ",",
        mode: "skip_existing",
        source_name: "s".repeat(individualFinanceImportSourceNameMaxLength + 1),
      });

    expect(tooLongSourceName.status).toBe(400);
    expect(tooLongSourceName.body.message).toContain(
      `Source name must be ${individualFinanceImportSourceNameMaxLength} characters or fewer`,
    );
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
        limit: 100,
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

    const invalidInvoiceList = await request(app)
      .get("/api/individual/finance/invoices")
      .query({ limit: 101 })
      .set("Authorization", `Bearer ${individualToken}`);

    expect(invalidInvoiceList.status).toBe(400);
    expect(invalidInvoiceList.body.message).toContain(
      "Number must be less than or equal to 100",
    );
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

    const invalidRange = await request(app)
      .get("/api/individual/finance/reports")
      .query({
        start_date: "2026-02-01",
        end_date: "2026-01-01",
      })
      .set("Authorization", `Bearer ${individualToken}`);

    expect(invalidRange.status).toBe(400);
    expect(invalidRange.body.message).toContain(
      "start_date must be before or equal to end_date",
    );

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
