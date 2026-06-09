import { type Response, Router } from "express";
import type {
  ParentFee,
  ParentFeePayment,
  ParentFeePaymentsListResponse,
  ParentFeesListResponse,
} from "../../../shared/parent-fees";
import type {
  PaymentCheckoutRequest,
  PaymentCheckoutResponse,
  PaymentCheckoutSession,
  PaymentProviderId,
  PaymentStatusResponse,
} from "../../../shared/payments";
import config from "../../config";
import { qAll, qGet } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { listGuardianChildIds, parentCanAccessStudent } from "../../services/guardian-access";
import {
  attachCheckoutSession,
  createPendingPaymentIntent,
  findReusablePendingCheckout,
  getPaymentStatusSnapshot,
  markPaymentIntentFailed,
} from "../../services/payments/ledger";
import {
  createPaymentCheckoutSession,
  requireConfiguredPaymentProvider,
} from "../../services/payments/providers";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  parentFeeCheckoutSchema,
  parentFeePaymentStatusSchema,
  parentFeePaymentsListSchema,
  parentFeesListSchema,
} from "../../validations";

const PAYMENT_TOTAL_SQL = `COALESCE((
    SELECT SUM(p.amount)
    FROM payment_transactions p
    WHERE p.invoice_id = i.id
      AND p.school_id = i.school_id
      AND p.status = 'completed'
  ), 0)`;

const COLS = `i.id, i.invoice_number, i.type, i.student_id,
  s.name AS student_name, i.vendor_name, i.amount, i.status,
  i.due_date, i.description,
  ${PAYMENT_TOTAL_SQL} AS paid_amount,
  CASE
    WHEN i.amount - ${PAYMENT_TOTAL_SQL} < 0 THEN 0
    ELSE i.amount - ${PAYMENT_TOTAL_SQL}
  END AS balance_due,
  (
    SELECT COUNT(*)
    FROM payment_transactions p
    WHERE p.invoice_id = i.id
      AND p.school_id = i.school_id
      AND p.status = 'completed'
  ) AS payment_count,
  (
    SELECT p.amount
    FROM payment_transactions p
    WHERE p.invoice_id = i.id
      AND p.school_id = i.school_id
      AND p.status = 'completed'
    ORDER BY COALESCE(p.processed_at, p.created_at) DESC,
      p.created_at DESC,
      p.id DESC
    LIMIT 1
  ) AS last_payment_amount,
  (
    SELECT p.currency
    FROM payment_transactions p
    WHERE p.invoice_id = i.id
      AND p.school_id = i.school_id
      AND p.status = 'completed'
    ORDER BY COALESCE(p.processed_at, p.created_at) DESC,
      p.created_at DESC,
      p.id DESC
    LIMIT 1
  ) AS last_payment_currency,
  (
    SELECT p.method
    FROM payment_transactions p
    WHERE p.invoice_id = i.id
      AND p.school_id = i.school_id
      AND p.status = 'completed'
    ORDER BY COALESCE(p.processed_at, p.created_at) DESC,
      p.created_at DESC,
      p.id DESC
    LIMIT 1
  ) AS last_payment_method,
  (
    SELECT p.status
    FROM payment_transactions p
    WHERE p.invoice_id = i.id
      AND p.school_id = i.school_id
      AND p.status = 'completed'
    ORDER BY datetime(COALESCE(p.processed_at, p.created_at)) DESC,
      datetime(p.created_at) DESC,
      p.id DESC
    LIMIT 1
  ) AS last_payment_status,
  (
    SELECT COALESCE(p.processed_at, p.created_at)
    FROM payment_transactions p
    WHERE p.invoice_id = i.id
      AND p.school_id = i.school_id
      AND p.status = 'completed'
    ORDER BY datetime(COALESCE(p.processed_at, p.created_at)) DESC,
      datetime(p.created_at) DESC,
      p.id DESC
    LIMIT 1
  ) AS last_payment_at,
  i.school_id, i.created_at, i.updated_at`;

const PAYMENT_COLS = `p.id, p.invoice_id, i.invoice_number, p.student_id,
  s.name AS student_name, p.amount, p.currency, p.method, p.status,
  p.gateway_ref, p.provider, p.provider_payment_id,
  p.refund_amount, p.refund_reason, p.refund_provider_id,
  p.checkout_url, p.processed_at, p.refunded_at, p.is_autopay,
  p.school_id, p.created_at, p.updated_at`;

interface ParentFeeCheckoutInvoice extends ParentFee {
  school_id: string;
}

function getFrontendBaseUrl() {
  try {
    return new URL(config.frontendUrl);
  } catch {
    throw new AppError("Frontend URL is not configured correctly.", 500);
  }
}

function normalizeReturnUrl(pathValue: string | undefined, fallback: string) {
  const frontendBaseUrl = getFrontendBaseUrl();
  const fallbackUrl = new URL(fallback, frontendBaseUrl).toString();
  const candidate = pathValue?.trim();

  if (!candidate) {
    return fallbackUrl;
  }

  if (candidate.startsWith("//") || candidate.includes("\\")) {
    throw new AppError("Payment return path must stay on this application.", 400);
  }

  let resolvedUrl: URL;
  try {
    resolvedUrl =
      candidate.startsWith("http://") || candidate.startsWith("https://")
        ? new URL(candidate)
        : new URL(candidate.startsWith("/") ? candidate : `/${candidate}`, frontendBaseUrl);
  } catch {
    throw new AppError("Payment return path is invalid.", 400);
  }

  if (resolvedUrl.origin !== frontendBaseUrl.origin) {
    throw new AppError("Payment return path must stay on this application.", 400);
  }

  return resolvedUrl.toString();
}

function getParentCheckoutInvoice(invoiceId: string, schoolId: string) {
  return qGet<ParentFeeCheckoutInvoice>(
    `SELECT ${COLS}
       FROM invoices i
       LEFT JOIN students s ON i.student_id = s.id
       WHERE i.id = ? AND i.school_id = ? AND i.deleted_at IS NULL`,
    [invoiceId, schoolId],
  );
}

function paymentMethodForProvider(provider: PaymentProviderId) {
  return provider === "stripe_ach" ? "ach" : "card";
}

function getRequiredParentSchoolId(req: AuthRequest) {
  const schoolId = req.user.school_id;
  if (!schoolId) {
    throw new AppError("School-scoped parent access required", 403);
  }
  return schoolId;
}

function getCheckoutRequestBody(req: AuthRequest) {
  return req.body as PaymentCheckoutRequest;
}

async function getAccessibleCheckoutInvoice(req: AuthRequest, schoolId: string) {
  const invoice = await getParentCheckoutInvoice(req.params.invoiceId, schoolId);
  if (!invoice?.student_id) {
    throw new AppError("Invoice not found", 404);
  }

  if (!(await parentCanAccessStudent(req.user, invoice.student_id, "fees"))) {
    throw new AppError("Invoice not found", 404);
  }

  return invoice;
}

function getPayableInvoiceAmount(invoice: ParentFeeCheckoutInvoice) {
  if (invoice.status === "cancelled") {
    throw new AppError("Cancelled invoices cannot accept payments", 400);
  }

  const amount = Math.max(0, Number(invoice.balance_due ?? invoice.amount ?? 0));
  if (amount <= 0 || invoice.status === "paid") {
    throw new AppError("This invoice has no outstanding balance.", 409);
  }

  return amount;
}

function buildReusableCheckoutSession(input: {
  amount: number;
  currency: string;
  id: string;
  invoiceId: string;
  provider: PaymentProviderId;
  providerPaymentId: string | null;
  checkoutUrl: string;
}): PaymentCheckoutSession {
  return {
    id: input.providerPaymentId ?? input.id,
    provider: input.provider,
    payment_id: input.id,
    invoice_id: input.invoiceId,
    amount: input.amount,
    currency: input.currency,
    status: "pending",
    checkout_url: input.checkoutUrl,
    expires_at: null,
  };
}

async function createProviderCheckout(input: {
  amount: number;
  body: PaymentCheckoutRequest;
  invoice: ParentFeeCheckoutInvoice;
  paymentId: string;
  schoolId: string;
}) {
  return createPaymentCheckoutSession({
    provider: input.body.provider,
    paymentId: input.paymentId,
    invoiceId: input.invoice.id,
    invoiceNumber: input.invoice.invoice_number,
    amount: input.amount,
    currency: "USD",
    description: `Invoice ${input.invoice.invoice_number}`,
    successUrl: normalizeReturnUrl(
      input.body.success_path,
      `/p/fees/history?payment=${input.paymentId}&status=success`,
    ),
    cancelUrl: normalizeReturnUrl(
      input.body.cancel_path,
      `/p/fees/outstanding?payment=${input.paymentId}&status=cancelled`,
    ),
    schoolId: input.schoolId,
    studentId: input.invoice.student_id,
  });
}

async function createParentCheckoutSession(req: AuthRequest): Promise<PaymentCheckoutSession> {
  const schoolId = getRequiredParentSchoolId(req);
  const body = getCheckoutRequestBody(req);
  const invoice = await getAccessibleCheckoutInvoice(req, schoolId);
  const amount = getPayableInvoiceAmount(invoice);
  requireConfiguredPaymentProvider(body.provider);

  const reusableCheckout = await findReusablePendingCheckout({
    invoiceId: invoice.id,
    schoolId,
    provider: body.provider,
  });

  if (reusableCheckout?.checkout_url) {
    return buildReusableCheckoutSession({
      amount: reusableCheckout.amount,
      currency: reusableCheckout.currency,
      id: reusableCheckout.id,
      invoiceId: invoice.id,
      provider: body.provider,
      providerPaymentId: reusableCheckout.provider_payment_id,
      checkoutUrl: reusableCheckout.checkout_url,
    });
  }

  const paymentId = await createPendingPaymentIntent({
    invoiceId: invoice.id,
    studentId: invoice.student_id,
    amount,
    currency: "USD",
    method: paymentMethodForProvider(body.provider),
    provider: body.provider,
    schoolId,
  });

  try {
    const session = await createProviderCheckout({ amount, body, invoice, paymentId, schoolId });
    await attachCheckoutSession({
      paymentId,
      schoolId,
      providerPaymentId: session.id,
      checkoutUrl: session.checkout_url,
      providerPayload: JSON.stringify(session),
    });
    return session;
  } catch (error) {
    await markPaymentIntentFailed({
      paymentId,
      schoolId,
      providerPayload: providerPayload(error),
    });
    throw error;
  }
}

function providerPayload(value: unknown) {
  if (value instanceof Error) {
    return JSON.stringify({ message: value.message });
  }

  return JSON.stringify({ message: "Payment provider request failed." });
}

const router = Router();
router.use(protect);
router.use(restrictTo("parent"));

// GET /api/parent/fees - invoices for all children of this parent.
router.get(
  "/",
  validate(parentFeesListSchema),
  catchAsync(async (req: AuthRequest, res: Response<ParentFeesListResponse>) => {
    const ids = await listGuardianChildIds(req.user, "fees");

    if (ids.length === 0) {
      res.json({ status: "success", data: [] });
      return;
    }

    const childIdMarkers = ids.map(() => "?").join(", ");
    const fees = await qAll<ParentFee>(
      `SELECT ${COLS}
         FROM invoices i
         LEFT JOIN students s ON i.student_id = s.id
         WHERE i.student_id IN (${childIdMarkers}) AND i.school_id = ?
           AND i.deleted_at IS NULL
         ORDER BY i.due_date ASC`,
      [...ids, req.user.school_id],
    );

    res.json({ status: "success", data: fees });
  }),
);

// GET /api/parent/fees/payments - payment transactions for linked children.
router.get(
  "/payments",
  validate(parentFeePaymentsListSchema),
  catchAsync(async (req: AuthRequest, res: Response<ParentFeePaymentsListResponse>) => {
    const ids = await listGuardianChildIds(req.user, "fees");

    if (ids.length === 0) {
      res.json({ status: "success", data: [] });
      return;
    }

    const childIdMarkers = ids.map(() => "?").join(", ");
    const payments = await qAll<ParentFeePayment>(
      `SELECT ${PAYMENT_COLS}
         FROM payment_transactions p
         JOIN students s ON s.id = p.student_id AND s.school_id = p.school_id
         LEFT JOIN invoices i ON i.id = p.invoice_id AND i.school_id = p.school_id
         WHERE p.student_id IN (${childIdMarkers}) AND p.school_id = ?
         ORDER BY COALESCE(p.processed_at, p.created_at) DESC,
           p.created_at DESC,
           p.id DESC`,
      [...ids, req.user.school_id],
    );

    res.json({ status: "success", data: payments });
  }),
);

router.get(
  "/payments/:paymentId/status",
  validate(parentFeePaymentStatusSchema),
  catchAsync(async (req: AuthRequest, res: Response<PaymentStatusResponse>) => {
    const schoolId = req.user.school_id;
    if (!schoolId) {
      throw new AppError("School-scoped parent access required", 403);
    }

    const snapshot = await getPaymentStatusSnapshot(req.params.paymentId, schoolId);
    if (!snapshot) {
      throw new AppError("Payment transaction not found", 404);
    }

    if (!(await parentCanAccessStudent(req.user, snapshot.student_id, "fees"))) {
      throw new AppError("Payment transaction not found", 404);
    }

    res.json({
      status: "success",
      data: snapshot,
    });
  }),
);

router.post(
  "/:invoiceId/checkout",
  validate(parentFeeCheckoutSchema),
  catchAsync(async (req: AuthRequest, res: Response<PaymentCheckoutResponse>) => {
    const session = await createParentCheckoutSession(req);
    res.status(201).json({ status: "success", data: session });
  }),
);

export default router;
