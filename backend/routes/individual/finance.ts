import { Router, type Response } from "express";
import { v4 as uuidv4 } from "uuid";
import config from "../../config";
import db from "../../db";
import { AuthRequest } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { sendEmail } from "../../utils/email";
import {
  buildFinanceReportCsv,
  buildImportPreview,
  createImportRunRecord,
  createInvoiceNumber,
  fetchClientDetail,
  fetchClientListPage,
  fetchFinanceAccountProfile,
  fetchInvoiceDetail,
  fetchInvoiceListPage,
  fetchFinanceReportData,
  fetchImportRunHistory,
  fetchLatestInvoiceForTemplatePreview,
  findClientForAccount,
  findImportMatch,
  findInvoiceForAccount,
  findTemplateForAccount,
  LINE_ITEM_SELECT,
  normalizeBillingAddressJson,
  normalizeCurrency,
  normalizeJsonText,
  normalizeOptionalText,
  parseInvoiceMetadata,
  parseTemplateConfig,
  recalculateInvoiceTotal,
  renderInvoiceDelivery,
  renderInvoiceTemplatePreview,
  requireAccountId,
  syncInvoiceSettlementState,
  TEMPLATE_SELECT,
  type FinanceClientListQuery,
  type FinanceImportPayload,
  type FinanceInvoiceListQuery,
  type FinanceInvoicePaymentRow,
  type FinanceLineItemRow,
  type FinanceTemplateConfig,
  type FinanceTemplateRenderSource,
  type FinanceTemplateRow,
  normalizeTemplateConfigJson,
} from "./finance-lib";
import {
  financeClientCreateSchema,
  financeClientListQuerySchema,
  financeClientParamsSchema,
  financeClientUpdateSchema,
  financeImportCommitSchema,
  financeImportHistoryQuerySchema,
  financeImportPreviewSchema,
  financeInvoiceCreateSchema,
  financeInvoiceListQuerySchema,
  financeInvoiceParamsSchema,
  financeInvoicePaymentCreateSchema,
  financeInvoicePaymentDeleteSchema,
  financeInvoicePaymentUpdateSchema,
  financeInvoiceSendSchema,
  financeInvoiceUpdateSchema,
  financeLineItemCreateSchema,
  financeLineItemDeleteSchema,
  financeLineItemUpdateSchema,
  financeReportQuerySchema,
  financeTemplateCreateSchema,
  financeTemplateParamsSchema,
  financeTemplatePreviewSchema,
  financeTemplateUpdateSchema,
} from "../../validations";

const router = Router();

interface FinanceTemplatePreviewBody {
  template_id?: string | null;
  invoice_id?: string | null;
  subject?: string | null;
  body_html?: string | null;
  config?: FinanceTemplateConfig;
}

const CLIENT_VIEW_OPTIONS = [
  "all",
  "attention",
  "uninvoiced",
] as const satisfies readonly NonNullable<FinanceClientListQuery["view"]>[];

const CLIENT_SORT_OPTIONS = [
  "updated_at",
  "created_at",
  "name",
  "outstanding_total",
  "total_billed",
  "invoice_count",
] as const satisfies readonly NonNullable<FinanceClientListQuery["sortBy"]>[];

const INVOICE_STATUS_OPTIONS = [
  "all",
  "draft",
  "sent",
  "paid",
  "cancelled",
  "overdue",
] as const satisfies readonly NonNullable<FinanceInvoiceListQuery["status"]>[];

const INVOICE_SORT_OPTIONS = [
  "created_at",
  "updated_at",
  "due_date",
  "total_amount",
  "invoice_number",
  "status",
] as const satisfies readonly NonNullable<FinanceInvoiceListQuery["sortBy"]>[];

const SORT_DIRECTION_OPTIONS = [
  "asc",
  "desc",
] as const satisfies readonly NonNullable<FinanceClientListQuery["sortDir"]>[];

function readQueryOption<TOption extends string>(
  value: unknown,
  options: readonly TOption[],
): TOption | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  return options.find((option) => option === value);
}

router.get(
  "/finance/clients",
  validate(financeClientListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    res.json({
      status: "success",
      ...fetchClientListPage(accountId, {
        search:
          typeof req.query.search === "string" ? req.query.search : undefined,
        view: readQueryOption(req.query.view, CLIENT_VIEW_OPTIONS),
        page: Number(req.query.page) || 1,
        limit: Number(req.query.limit) || 12,
        sortBy: readQueryOption(req.query.sortBy, CLIENT_SORT_OPTIONS),
        sortDir: readQueryOption(req.query.sortDir, SORT_DIRECTION_OPTIONS),
      }),
    });
  }),
);

router.post(
  "/finance/clients",
  validate(financeClientCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!name) throw new AppError("Client name is required.", 400);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO finance_clients (
        id, individual_account_id, name, email, phone, billing_address_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    ).run(
      id,
      accountId,
      name,
      normalizeOptionalText(req.body?.email),
      normalizeOptionalText(req.body?.phone),
      normalizeBillingAddressJson(
        req.body?.billing_address ?? req.body?.billing_address_json,
        "{}",
      ),
    );

    res.status(201).json({
      status: "success",
      data: fetchClientDetail(accountId, id),
    });
  }),
);

router.get(
  "/finance/clients/:id",
  validate(financeClientParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const client = fetchClientDetail(requireAccountId(req), req.params.id);
    if (!client) throw new AppError("Client not found.", 404);
    res.json({ status: "success", data: client });
  }),
);

router.patch(
  "/finance/clients/:id",
  validate(financeClientUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    const existing = findClientForAccount(req.params.id, accountId);
    if (!existing) throw new AppError("Client not found.", 404);

    const name =
      typeof req.body?.name === "string" ? req.body.name.trim() : undefined;
    const email =
      req.body?.email !== undefined
        ? normalizeOptionalText(req.body.email)
        : existing.email;
    const phone =
      req.body?.phone !== undefined
        ? normalizeOptionalText(req.body.phone)
        : existing.phone;
    const billingAddressJson =
      req.body?.billing_address !== undefined ||
      req.body?.billing_address_json !== undefined
        ? normalizeBillingAddressJson(
            req.body?.billing_address ?? req.body?.billing_address_json,
            existing.billing_address_json,
          )
        : existing.billing_address_json;

    db.prepare(
      `UPDATE finance_clients
       SET name = COALESCE(?, name),
           email = ?,
           phone = ?,
           billing_address_json = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND individual_account_id = ?`,
    ).run(name ?? null, email, phone, billingAddressJson, req.params.id, accountId);

    res.json({
      status: "success",
      data: fetchClientDetail(accountId, req.params.id),
    });
  }),
);

router.delete(
  "/finance/clients/:id",
  validate(financeClientParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    if (!findClientForAccount(req.params.id, accountId)) {
      throw new AppError("Client not found.", 404);
    }

    db.prepare(
      `UPDATE finance_invoices
       SET client_id = NULL, updated_at = CURRENT_TIMESTAMP
       WHERE client_id = ? AND individual_account_id = ?`,
    ).run(req.params.id, accountId);
    db.prepare(
      `DELETE FROM finance_clients WHERE id = ? AND individual_account_id = ?`,
    ).run(req.params.id, accountId);

    res.status(204).send();
  }),
);

router.get(
  "/finance/invoices",
  validate(financeInvoiceListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    res.json({
      status: "success",
      ...fetchInvoiceListPage(accountId, {
        search:
          typeof req.query.search === "string" ? req.query.search : undefined,
        status: readQueryOption(req.query.status, INVOICE_STATUS_OPTIONS),
        client_id:
          typeof req.query.client_id === "string"
            ? req.query.client_id
            : undefined,
        page: Number(req.query.page) || 1,
        limit: Number(req.query.limit) || 12,
        sortBy: readQueryOption(req.query.sortBy, INVOICE_SORT_OPTIONS),
        sortDir: readQueryOption(req.query.sortDir, SORT_DIRECTION_OPTIONS),
      }),
    });
  }),
);

router.post(
  "/finance/invoices",
  validate(financeInvoiceCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    const clientId =
      typeof req.body?.client_id === "string"
        ? req.body.client_id.trim() || null
        : null;
    if (clientId && !findClientForAccount(clientId, accountId)) {
      throw new AppError("Client not found.", 404);
    }

    const metadataJson = normalizeJsonText(
      req.body?.metadata_json,
      "invoice metadata",
      "{}",
    );
    const metadata = parseInvoiceMetadata(metadataJson);
    if (
      metadata.template_id &&
      typeof metadata.template_id === "string" &&
      !findTemplateForAccount(metadata.template_id, accountId)
    ) {
      throw new AppError("Template not found.", 404);
    }

    const id = uuidv4();
    db.prepare(
      `INSERT INTO finance_invoices (
        id, invoice_number, client_id, individual_account_id, status, total_amount, currency, due_date, metadata_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    ).run(
      id,
      createInvoiceNumber(),
      clientId,
      accountId,
      typeof req.body?.status === "string" ? req.body.status : "draft",
      typeof req.body?.total_amount === "number" ? req.body.total_amount : null,
      normalizeCurrency(req.body?.currency),
      typeof req.body?.due_date === "string" ? req.body.due_date : null,
      metadataJson,
    );

    res.status(201).json({
      status: "success",
      data: fetchInvoiceDetail(accountId, id),
    });
  }),
);

router.get(
  "/finance/invoices/:id",
  validate(financeInvoiceParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const invoice = fetchInvoiceDetail(requireAccountId(req), req.params.id);
    if (!invoice) throw new AppError("Invoice not found.", 404);
    res.json({ status: "success", data: invoice });
  }),
);

router.patch(
  "/finance/invoices/:id",
  validate(financeInvoiceUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    const invoice = findInvoiceForAccount(req.params.id, accountId);
    if (!invoice) throw new AppError("Invoice not found.", 404);

    const clientId =
      req.body?.client_id !== undefined
        ? typeof req.body.client_id === "string"
          ? req.body.client_id.trim() || null
          : null
        : invoice.client_id;
    if (clientId && !findClientForAccount(clientId, accountId)) {
      throw new AppError("Client not found.", 404);
    }

    const metadataJson =
      req.body?.metadata_json !== undefined
        ? normalizeJsonText(
            req.body.metadata_json,
            "invoice metadata",
            invoice.metadata_json,
          )
        : invoice.metadata_json;
    const metadata = parseInvoiceMetadata(metadataJson);
    if (
      metadata.template_id &&
      typeof metadata.template_id === "string" &&
      !findTemplateForAccount(metadata.template_id, accountId)
    ) {
      throw new AppError("Template not found.", 404);
    }

    db.prepare(
      `UPDATE finance_invoices
       SET client_id = ?,
           status = COALESCE(?, status),
           currency = COALESCE(?, currency),
           due_date = ?,
           metadata_json = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND individual_account_id = ?`,
    ).run(
      clientId,
      typeof req.body?.status === "string" ? req.body.status : null,
      req.body?.currency !== undefined ? normalizeCurrency(req.body.currency) : null,
      req.body?.due_date !== undefined
        ? typeof req.body.due_date === "string"
          ? req.body.due_date
          : null
        : invoice.due_date,
      metadataJson,
      req.params.id,
      accountId,
    );

    res.json({
      status: "success",
      data: fetchInvoiceDetail(accountId, req.params.id),
    });
  }),
);

router.delete(
  "/finance/invoices/:id",
  validate(financeInvoiceParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    if (!findInvoiceForAccount(req.params.id, accountId)) {
      throw new AppError("Invoice not found.", 404);
    }

    db.prepare(`DELETE FROM finance_invoice_payments WHERE invoice_id = ?`).run(
      req.params.id,
    );
    db.prepare(`DELETE FROM finance_invoice_deliveries WHERE invoice_id = ?`).run(
      req.params.id,
    );
    db.prepare(`DELETE FROM finance_invoice_line_items WHERE invoice_id = ?`).run(
      req.params.id,
    );
    db.prepare(
      `DELETE FROM finance_invoices WHERE id = ? AND individual_account_id = ?`,
    ).run(req.params.id, accountId);
    res.status(204).send();
  }),
);

router.post(
  "/finance/invoices/:id/send",
  validate(financeInvoiceSendSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    const invoice = fetchInvoiceDetail(accountId, req.params.id);
    if (!invoice) {
      throw new AppError("Invoice not found.", 404);
    }

    if (invoice.status === "cancelled") {
      throw new AppError("Cancelled invoices cannot be sent.", 400);
    }

    if (invoice.status === "paid") {
      throw new AppError("Paid invoices cannot be sent.", 400);
    }

    if (!invoice.client || !invoice.client.email) {
      throw new AppError(
        "A billing email is required on the linked client before sending.",
        400,
      );
    }

    const hasTemplateOverride = Object.prototype.hasOwnProperty.call(
      req.body ?? {},
      "template_id",
    );
    const requestedTemplateId =
      typeof req.body?.template_id === "string" ? req.body.template_id.trim() : "";
    const metadata = parseInvoiceMetadata(invoice.metadata_json);
    const templateId = hasTemplateOverride
      ? requestedTemplateId
      : metadata.template_id || "";
    const template = templateId
      ? findTemplateForAccount(templateId, accountId)
      : hasTemplateOverride
        ? null
        : invoice.template;

    if (templateId && !template) {
      throw new AppError("Template not found.", 404);
    }

    const deliveryPayload = renderInvoiceDelivery({
      invoice,
      client: invoice.client,
      template: template ?? null,
      accountProfile: fetchFinanceAccountProfile(accountId),
    });

    let deliveryStatus: "recorded" | "sent" | "failed" = "recorded";
    let failureMessage: string | null = null;
    let successMessage =
      "Delivery recorded. SMTP is not configured, so the invoice email was not dispatched.";

    if (config.smtpHost) {
      try {
        await sendEmail({
          to: deliveryPayload.recipient_email,
          subject: deliveryPayload.subject,
          html: deliveryPayload.body_html,
          text: deliveryPayload.text,
        });
        deliveryStatus = "sent";
        successMessage = `Invoice sent to ${deliveryPayload.recipient_email}.`;
      } catch (error) {
        deliveryStatus = "failed";
        failureMessage =
          error instanceof Error ? error.message : "Invoice delivery failed.";
        successMessage = `Delivery attempt failed and was recorded: ${failureMessage}`;
      }
    }

    const deliveryId = uuidv4();
    db.prepare(
      `INSERT INTO finance_invoice_deliveries (
         id,
         invoice_id,
         individual_account_id,
         template_id,
         recipient_email,
         subject,
         body_html,
         status,
         failure_message,
         sent_at,
         created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
    ).run(
      deliveryId,
      invoice.id,
      accountId,
      deliveryPayload.template_id,
      deliveryPayload.recipient_email,
      deliveryPayload.subject,
      deliveryPayload.body_html,
      deliveryStatus,
      failureMessage,
      deliveryStatus === "sent" ? new Date().toISOString() : null,
    );

    db.prepare(
      `UPDATE finance_invoices
       SET status = CASE WHEN status = 'cancelled' THEN status ELSE 'sent' END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND individual_account_id = ?`,
    ).run(req.params.id, accountId);

    res.json({
      status: "success",
      data: {
        invoice: fetchInvoiceDetail(accountId, req.params.id),
        delivery: db
          .prepare(
            `SELECT id, invoice_id, template_id, recipient_email, subject, body_html, status, failure_message, sent_at, created_at
             FROM finance_invoice_deliveries
             WHERE id = ?
             LIMIT 1`,
          )
          .get(deliveryId),
        message: successMessage,
      },
    });
  }),
);

router.post(
  "/finance/invoices/:id/mark-paid",
  validate(financeInvoiceParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    const invoice = findInvoiceForAccount(req.params.id, accountId);
    if (!invoice) {
      throw new AppError("Invoice not found.", 404);
    }

    if (invoice.status === "cancelled") {
      throw new AppError("Cancelled invoices cannot be paid.", 400);
    }

    if (invoice.balance_due <= 0) {
      throw new AppError("This invoice is already fully settled.", 400);
    }

    const paymentId = uuidv4();
    db.prepare(
      `INSERT INTO finance_invoice_payments (
         id,
         invoice_id,
         individual_account_id,
         entry_type,
         amount,
         currency,
         payment_date,
         reference,
         note,
         created_at
       ) VALUES (?, ?, ?, 'payment', ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
    ).run(
      paymentId,
      req.params.id,
      accountId,
      invoice.balance_due,
      invoice.currency,
      new Date().toISOString(),
      "manual-settle",
      "Settled from mark-paid shortcut.",
    );
    syncInvoiceSettlementState(req.params.id);

    res.json({
      status: "success",
      data: {
        invoice: fetchInvoiceDetail(accountId, req.params.id),
        payment: db
          .prepare(
            `SELECT id, invoice_id, entry_type, amount, currency, payment_date, reference, note, created_at
             FROM finance_invoice_payments
             WHERE id = ?
             LIMIT 1`,
          )
          .get(paymentId),
        message: "Invoice settled with a ledger payment entry.",
      },
    });
  }),
);

router.post(
  "/finance/invoices/:id/payments",
  validate(financeInvoicePaymentCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    const invoice = findInvoiceForAccount(req.params.id, accountId);
    if (!invoice) {
      throw new AppError("Invoice not found.", 404);
    }

    if (invoice.status === "cancelled") {
      throw new AppError("Cancelled invoices cannot accept payments.", 400);
    }

    const entryType =
      req.body?.entry_type === "refund" ? "refund" : "payment";
    const amount =
      typeof req.body?.amount === "number"
        ? req.body.amount
        : Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new AppError("Amount must be greater than zero.", 400);
    }

    if (entryType === "refund" && amount > invoice.paid_amount) {
      throw new AppError("Refund amount cannot exceed the collected amount.", 400);
    }

    const paymentId = uuidv4();
    db.prepare(
      `INSERT INTO finance_invoice_payments (
         id,
         invoice_id,
         individual_account_id,
         entry_type,
         amount,
         currency,
         payment_date,
         reference,
         note,
         created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
    ).run(
      paymentId,
      req.params.id,
      accountId,
      entryType,
      amount,
      invoice.currency,
      typeof req.body?.payment_date === "string"
        ? req.body.payment_date
        : new Date().toISOString(),
      normalizeOptionalText(req.body?.reference),
      normalizeOptionalText(req.body?.note),
    );
    syncInvoiceSettlementState(req.params.id);

    res.status(201).json({
      status: "success",
      data: {
        invoice: fetchInvoiceDetail(accountId, req.params.id),
        payment: db
          .prepare(
            `SELECT id, invoice_id, entry_type, amount, currency, payment_date, reference, note, created_at
             FROM finance_invoice_payments
             WHERE id = ?
             LIMIT 1`,
          )
          .get(paymentId),
        message:
          entryType === "refund"
            ? "Refund entry recorded."
            : "Payment entry recorded.",
      },
    });
  }),
);

router.patch(
  "/finance/invoices/:id/payments/:paymentId",
  validate(financeInvoicePaymentUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    const invoice = findInvoiceForAccount(req.params.id, accountId);
    if (!invoice) {
      throw new AppError("Invoice not found.", 404);
    }

    if (invoice.status === "cancelled") {
      throw new AppError("Cancelled invoices cannot update payments.", 400);
    }

    const existing = db
      .prepare(
        `SELECT id, invoice_id, entry_type, amount, currency, payment_date, reference, note, created_at
         FROM finance_invoice_payments
         WHERE id = ? AND invoice_id = ? AND individual_account_id = ?
         LIMIT 1`,
      )
      .get(req.params.paymentId, req.params.id, accountId) as
      | FinanceInvoicePaymentRow
      | undefined;

    if (!existing) {
      throw new AppError("Payment entry not found.", 404);
    }

    const entryType =
      req.body?.entry_type === "refund" || req.body?.entry_type === "payment"
        ? req.body.entry_type
        : existing.entry_type;
    const amount =
      req.body?.amount !== undefined
        ? typeof req.body.amount === "number"
          ? req.body.amount
          : Number(req.body.amount)
        : Number(existing.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      throw new AppError("Amount must be greater than zero.", 400);
    }

    if (entryType === "refund") {
      const netCollectedWithoutEntry = db
        .prepare(
          `SELECT COALESCE(
             SUM(CASE WHEN entry_type = 'payment' THEN amount ELSE -amount END),
             0
           ) as total
           FROM finance_invoice_payments
           WHERE invoice_id = ? AND individual_account_id = ? AND id <> ?`,
        )
        .get(req.params.id, accountId, req.params.paymentId) as
        | { total: number | string | null }
        | undefined;
      const refundableAmount = Number(netCollectedWithoutEntry?.total ?? 0);
      if (amount > refundableAmount) {
        throw new AppError(
          "Refund amount cannot exceed the collected amount.",
          400,
        );
      }
    }

    db.prepare(
      `UPDATE finance_invoice_payments
       SET entry_type = ?,
           amount = ?,
           payment_date = ?,
           reference = ?,
           note = ?
       WHERE id = ? AND invoice_id = ? AND individual_account_id = ?`,
    ).run(
      entryType,
      amount,
      req.body?.payment_date !== undefined
        ? typeof req.body.payment_date === "string"
          ? req.body.payment_date
          : existing.payment_date
        : existing.payment_date,
      req.body?.reference !== undefined
        ? normalizeOptionalText(req.body.reference)
        : existing.reference,
      req.body?.note !== undefined
        ? normalizeOptionalText(req.body.note)
        : existing.note,
      req.params.paymentId,
      req.params.id,
      accountId,
    );

    syncInvoiceSettlementState(req.params.id);

    const updatedPayment = db
      .prepare(
        `SELECT id, invoice_id, entry_type, amount, currency, payment_date, reference, note, created_at
         FROM finance_invoice_payments
         WHERE id = ? AND invoice_id = ? AND individual_account_id = ?
         LIMIT 1`,
      )
      .get(req.params.paymentId, req.params.id, accountId) as
      | FinanceInvoicePaymentRow
      | undefined;

    res.json({
      status: "success",
      data: {
        invoice: fetchInvoiceDetail(accountId, req.params.id),
        payment: updatedPayment,
        message: "Payment entry updated.",
      },
    });
  }),
);

router.delete(
  "/finance/invoices/:id/payments/:paymentId",
  validate(financeInvoicePaymentDeleteSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    if (!findInvoiceForAccount(req.params.id, accountId)) {
      throw new AppError("Invoice not found.", 404);
    }

    const existing = db
      .prepare(
        `SELECT id
         FROM finance_invoice_payments
         WHERE id = ? AND invoice_id = ? AND individual_account_id = ?
         LIMIT 1`,
      )
      .get(req.params.paymentId, req.params.id, accountId) as
      | { id: string }
      | undefined;

    if (!existing) {
      throw new AppError("Payment entry not found.", 404);
    }

    db.prepare(
      `DELETE FROM finance_invoice_payments
       WHERE id = ? AND invoice_id = ? AND individual_account_id = ?`,
    ).run(req.params.paymentId, req.params.id, accountId);
    syncInvoiceSettlementState(req.params.id);

    res.json({
      status: "success",
      data: {
        invoice: fetchInvoiceDetail(accountId, req.params.id),
        message: "Payment entry deleted.",
      },
    });
  }),
);

router.post(
  "/finance/invoices/:id/line-items",
  validate(financeLineItemCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    if (!findInvoiceForAccount(req.params.id, accountId)) {
      throw new AppError("Invoice not found.", 404);
    }

    const quantity =
      typeof req.body?.quantity === "number"
        ? req.body.quantity
        : Number(req.body?.quantity) || 1;
    const unitAmount =
      typeof req.body?.unit_amount === "number"
        ? req.body.unit_amount
        : Number(req.body?.unit_amount) || 0;
    const taxAmount =
      typeof req.body?.tax_amount === "number"
        ? req.body.tax_amount
        : Number(req.body?.tax_amount) || 0;
    const id = uuidv4();
    db.prepare(
      `INSERT INTO finance_invoice_line_items (
        id, invoice_id, description, quantity, unit_amount, tax_amount, line_total, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
    ).run(
      id,
      req.params.id,
      typeof req.body?.description === "string" ? req.body.description.trim() : "",
      quantity,
      unitAmount,
      taxAmount,
      Number(quantity * unitAmount + taxAmount),
    );
    recalculateInvoiceTotal(req.params.id);
    syncInvoiceSettlementState(req.params.id);

    const item = db
      .prepare(
        `SELECT ${LINE_ITEM_SELECT} FROM finance_invoice_line_items WHERE id = ? LIMIT 1`,
      )
      .get(id) as FinanceLineItemRow | undefined;

    res.status(201).json({ status: "success", data: item });
  }),
);

router.patch(
  "/finance/invoices/:id/line-items/:itemId",
  validate(financeLineItemUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    if (!findInvoiceForAccount(req.params.id, accountId)) {
      throw new AppError("Invoice not found.", 404);
    }

    const existing = db
      .prepare(
        `SELECT ${LINE_ITEM_SELECT}
         FROM finance_invoice_line_items
         WHERE id = ? AND invoice_id = ?
         LIMIT 1`,
      )
      .get(req.params.itemId, req.params.id) as FinanceLineItemRow | undefined;
    if (!existing) throw new AppError("Line item not found.", 404);

    const quantity =
      req.body?.quantity !== undefined
        ? typeof req.body.quantity === "number"
          ? req.body.quantity
          : Number(req.body.quantity)
        : existing.quantity;
    const unitAmount =
      req.body?.unit_amount !== undefined
        ? typeof req.body.unit_amount === "number"
          ? req.body.unit_amount
          : Number(req.body.unit_amount)
        : existing.unit_amount;
    const taxAmount =
      req.body?.tax_amount !== undefined
        ? typeof req.body.tax_amount === "number"
          ? req.body.tax_amount
          : Number(req.body.tax_amount)
        : existing.tax_amount;

    db.prepare(
      `UPDATE finance_invoice_line_items
       SET description = ?, quantity = ?, unit_amount = ?, tax_amount = ?, line_total = ?
       WHERE id = ? AND invoice_id = ?`,
    ).run(
      typeof req.body?.description === "string"
        ? req.body.description.trim()
        : existing.description,
      quantity,
      unitAmount,
      taxAmount,
      Number(quantity * unitAmount + taxAmount),
      req.params.itemId,
      req.params.id,
    );
    recalculateInvoiceTotal(req.params.id);
    syncInvoiceSettlementState(req.params.id);

    const item = db
      .prepare(
        `SELECT ${LINE_ITEM_SELECT} FROM finance_invoice_line_items WHERE id = ? LIMIT 1`,
      )
      .get(req.params.itemId) as FinanceLineItemRow | undefined;

    res.json({ status: "success", data: item });
  }),
);

router.delete(
  "/finance/invoices/:id/line-items/:itemId",
  validate(financeLineItemDeleteSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    if (!findInvoiceForAccount(req.params.id, accountId)) {
      throw new AppError("Invoice not found.", 404);
    }

    const existing = db
      .prepare(
        `SELECT id
         FROM finance_invoice_line_items
         WHERE id = ? AND invoice_id = ?
         LIMIT 1`,
      )
      .get(req.params.itemId, req.params.id) as { id: string } | undefined;
    if (!existing) {
      throw new AppError("Line item not found.", 404);
    }

    db.prepare(
      `DELETE FROM finance_invoice_line_items WHERE id = ? AND invoice_id = ?`,
    ).run(req.params.itemId, req.params.id);
    recalculateInvoiceTotal(req.params.id);
    syncInvoiceSettlementState(req.params.id);
    res.status(204).send();
  }),
);

router.get(
  "/finance/templates",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    const templateRows = db
      .prepare(
        `SELECT ${TEMPLATE_SELECT}
         FROM finance_templates
         WHERE individual_account_id = ?
         ORDER BY created_at DESC`,
      )
      .all(accountId) as Array<Omit<FinanceTemplateRow, "config">>;
    const templates = templateRows.map((template) => ({
      ...template,
      config: parseTemplateConfig(template.template_json),
    }));

    res.json({ status: "success", data: templates });
  }),
);

router.post(
  "/finance/templates/preview",
  validate(financeTemplatePreviewSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    const body = req.body as FinanceTemplatePreviewBody;
    const requestedTemplateId =
      typeof body.template_id === "string" ? body.template_id.trim() : "";
    const requestedInvoiceId =
      typeof body.invoice_id === "string" ? body.invoice_id.trim() : "";

    const savedTemplate = requestedTemplateId
      ? findTemplateForAccount(requestedTemplateId, accountId)
      : null;

    if (requestedTemplateId && !savedTemplate) {
      throw new AppError("Template not found.", 404);
    }

    const fallbackTemplateJson = savedTemplate?.template_json ?? "{}";
    const renderSource: FinanceTemplateRenderSource = {
      template_id: savedTemplate?.id ?? null,
      subject:
        body.subject !== undefined
          ? normalizeOptionalText(body.subject)
          : savedTemplate?.subject ?? null,
      body_html:
        body.body_html !== undefined
          ? typeof body.body_html === "string"
            ? body.body_html
            : null
          : savedTemplate?.body_html ?? null,
      config:
        body.config !== undefined
          ? parseTemplateConfig(
              normalizeTemplateConfigJson(body.config, fallbackTemplateJson),
            )
          : savedTemplate?.config ?? parseTemplateConfig(fallbackTemplateJson),
    };

    const selectedInvoice = requestedInvoiceId
      ? fetchInvoiceDetail(accountId, requestedInvoiceId)
      : fetchLatestInvoiceForTemplatePreview(accountId);

    if (requestedInvoiceId && !selectedInvoice) {
      throw new AppError("Invoice not found.", 404);
    }

    if (requestedInvoiceId && !selectedInvoice?.client) {
      throw new AppError(
        "Selected invoice must have a linked client before it can preview delivery fields.",
        400,
      );
    }

    const previewInvoice =
      selectedInvoice?.client || requestedInvoiceId ? selectedInvoice : null;
    const source = requestedInvoiceId
      ? "selected_invoice"
      : previewInvoice
        ? "latest_invoice"
        : "account_only";

    const preview = renderInvoiceTemplatePreview({
      invoice: previewInvoice,
      client: previewInvoice?.client ?? null,
      template: renderSource,
      accountProfile: fetchFinanceAccountProfile(accountId),
      source,
    });

    res.json({ status: "success", data: preview });
  }),
);

router.post(
  "/finance/templates",
  validate(financeTemplateCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    const name =
      typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!name) throw new AppError("Template name is required.", 400);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO finance_templates (
        id, individual_account_id, name, subject, body_html, template_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
    ).run(
      id,
      accountId,
      name,
      normalizeOptionalText(req.body?.subject),
      typeof req.body?.body_html === "string" ? req.body.body_html : null,
      normalizeTemplateConfigJson(
        req.body?.config ?? req.body?.template_json,
        JSON.stringify({
          placeholders: [
            "client_name",
            "account_name",
            "invoice_number",
            "due_date",
            "total_amount",
            "balance_due",
          ],
          tone: "professional",
        }),
      ),
    );

    res.status(201).json({
      status: "success",
      data: findTemplateForAccount(id, accountId),
    });
  }),
);

router.patch(
  "/finance/templates/:id",
  validate(financeTemplateUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    const template = findTemplateForAccount(req.params.id, accountId);
    if (!template) throw new AppError("Template not found.", 404);

    db.prepare(
      `UPDATE finance_templates
       SET name = COALESCE(?, name),
           subject = ?,
           body_html = ?,
           template_json = ?
       WHERE id = ? AND individual_account_id = ?`,
    ).run(
      typeof req.body?.name === "string" ? req.body.name.trim() : null,
      req.body?.subject !== undefined
        ? normalizeOptionalText(req.body.subject)
        : template.subject,
      req.body?.body_html !== undefined
        ? typeof req.body.body_html === "string"
          ? req.body.body_html
          : null
        : template.body_html,
      req.body?.config !== undefined || req.body?.template_json !== undefined
        ? normalizeTemplateConfigJson(
            req.body?.config ?? req.body?.template_json,
            template.template_json || "{}",
          )
        : template.template_json,
      req.params.id,
      accountId,
    );

    res.json({
      status: "success",
      data: findTemplateForAccount(req.params.id, accountId),
    });
  }),
);

router.delete(
  "/finance/templates/:id",
  validate(financeTemplateParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    if (!findTemplateForAccount(req.params.id, accountId)) {
      throw new AppError("Template not found.", 404);
    }
    db.prepare(
      `DELETE FROM finance_templates WHERE id = ? AND individual_account_id = ?`,
    ).run(req.params.id, accountId);
    res.status(204).send();
  }),
);

router.post(
  "/finance/import/clients/preview",
  validate(financeImportPreviewSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    res.json({
      status: "success",
      data: buildImportPreview(requireAccountId(req), req.body as FinanceImportPayload),
    });
  }),
);

router.post(
  "/finance/import/clients/commit",
  validate(financeImportCommitSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    const preview = buildImportPreview(accountId, req.body as FinanceImportPayload);
    const mode = (req.body?.mode || "skip_existing") as "skip_existing" | "upsert";
    const delimiter =
      typeof req.body?.delimiter === "string" && req.body.delimiter.length === 1
        ? req.body.delimiter
        : ",";

    const commitImport = db.transaction(() => {
      let imported = 0;
      let updated = 0;
      let skipped = 0;
      const errors: string[] = [];

      for (const row of preview.rows) {
        const blockingErrors = row.errors.filter(
          (error) => error !== "Existing client with the same email will be skipped.",
        );
        if (blockingErrors.length > 0) {
          skipped += 1;
          errors.push(`Row ${row.index}: ${blockingErrors.join(" ")}`);
          continue;
        }

        const match = findImportMatch(accountId, row.email);
        if (match && mode === "skip_existing") {
          skipped += 1;
          continue;
        }

        if (match && mode === "upsert") {
          db.prepare(
            `UPDATE finance_clients
             SET name = ?, email = ?, phone = ?, billing_address_json = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ? AND individual_account_id = ?`,
          ).run(
            row.name,
            row.email,
            row.phone,
            row.billing_address_json,
            match.id,
            accountId,
          );
          updated += 1;
          continue;
        }

        db.prepare(
          `INSERT INTO finance_clients (
            id, individual_account_id, name, email, phone, billing_address_json, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        ).run(
          uuidv4(),
          accountId,
          row.name,
          row.email,
          row.phone,
          row.billing_address_json,
        );
        imported += 1;
      }

      const summary = {
        total_rows: preview.summary.total_rows,
        imported,
        updated,
        skipped,
        errors,
      };

      return {
        ...summary,
        run: createImportRunRecord({
          accountId,
          sourceName:
            typeof req.body?.source_name === "string" ? req.body.source_name : null,
          delimiter,
          mode,
          totalRows: preview.summary.total_rows,
          importedCount: imported,
          updatedCount: updated,
          skippedCount: skipped,
          invalidCount: preview.summary.invalid_rows,
          errors,
        }),
      };
    });

    res.json({ status: "success", data: commitImport() });
  }),
);

router.get(
  "/finance/import/clients/history",
  validate(financeImportHistoryQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    res.json({
      status: "success",
      data: fetchImportRunHistory(accountId, Number(req.query.limit) || 12),
    });
  }),
);

router.get(
  "/finance/reports",
  validate(financeReportQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    res.json({
      status: "success",
      data: fetchFinanceReportData(accountId, {
        start_date:
          typeof req.query.start_date === "string" ? req.query.start_date : undefined,
        end_date:
          typeof req.query.end_date === "string" ? req.query.end_date : undefined,
        client_id:
          typeof req.query.client_id === "string" ? req.query.client_id : undefined,
        status:
          typeof req.query.status === "string"
            ? (req.query.status as
                | "all"
                | "draft"
                | "sent"
                | "paid"
                | "cancelled"
                | "overdue")
            : undefined,
      }),
    });
  }),
);

router.get(
  "/finance/reports/export",
  validate(financeReportQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = requireAccountId(req);
    const csv = buildFinanceReportCsv(accountId, {
      start_date:
        typeof req.query.start_date === "string" ? req.query.start_date : undefined,
      end_date:
        typeof req.query.end_date === "string" ? req.query.end_date : undefined,
      client_id:
        typeof req.query.client_id === "string" ? req.query.client_id : undefined,
      status:
        typeof req.query.status === "string"
          ? (req.query.status as
              | "all"
              | "draft"
              | "sent"
              | "paid"
              | "cancelled"
              | "overdue")
          : undefined,
    });

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="individual-finance-report-${new Date().toISOString().slice(0, 10)}.csv"`,
    );
    res.send(csv);
  }),
);

export default router;
