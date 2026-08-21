import { type Request, type Response, Router } from "express";
import {
  isPaymentProviderId,
  type PaymentReconciliationResponse,
  type PaymentRefundRequest,
  type PaymentStatusResponse,
  type PaymentStatusSnapshot,
} from "../../../shared/payments";
import { protect, restrictToSuperAdmin } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  getPaymentStatusSnapshotById,
  listPaymentReconciliationRows,
  markPaymentRefunded,
} from "../../services/payments/ledger";
import { refundProviderPayment } from "../../services/payments/providers";
import {
  getProviderBillingSummary,
  listProviderBillingInvoices,
  listProviderBillingPlans,
} from "../../services/provider-console";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  providerBillingInvoicesQuerySchema,
  providerPaymentRefundSchema,
  providerStatsQuerySchema,
} from "../../validations/provider";

const router = Router();

router.use(protect);
router.use(restrictToSuperAdmin);

type ProviderRefundablePayment = PaymentStatusSnapshot & {
  provider: NonNullable<PaymentStatusSnapshot["provider"]>;
  provider_payment_id: string;
};

function normalizeRefundReason(reason: string | undefined) {
  const trimmed = reason?.trim();
  return trimmed ? trimmed : null;
}

function getRefundAmount(payment: PaymentStatusSnapshot, requestedAmount: number | undefined) {
  const amount = Number(requestedAmount ?? payment.amount);
  if (!(Number.isFinite(amount) && amount > 0)) {
    throw new AppError("Refund amount must be positive", 400);
  }

  if (amount !== Number(payment.amount)) {
    throw new AppError("Partial refunds are not supported by this payment ledger yet", 400);
  }

  return amount;
}

async function requireProviderRefundablePayment(
  paymentId: string,
): Promise<ProviderRefundablePayment> {
  const payment = await getPaymentStatusSnapshotById(paymentId);
  if (!payment) {
    throw new AppError("Payment transaction not found", 404);
  }

  if (payment.status !== "completed") {
    throw new AppError("Only completed transactions can be refunded", 400);
  }

  if (!(payment.provider && isPaymentProviderId(payment.provider))) {
    throw new AppError("Only provider-backed payments can be refunded from provider billing", 400);
  }

  if (!payment.provider_payment_id) {
    throw new AppError("Payment provider reference is missing for this transaction", 409);
  }

  return {
    ...payment,
    provider: payment.provider,
    provider_payment_id: payment.provider_payment_id,
  };
}

router.get(
  "/summary",
  validate(providerStatsQuerySchema),
  catchAsync(async (_req: Request, res: Response) => {
    res.json({
      status: "success",
      data: await getProviderBillingSummary(),
    });
  }),
);

router.get(
  "/invoices",
  validate(providerBillingInvoicesQuerySchema),
  catchAsync(async (req: Request, res: Response) => {
    const limit = Math.min(Math.max(Number(req.query.limit) || 200, 1), 500);
    res.json({
      status: "success",
      data: await listProviderBillingInvoices(limit),
    });
  }),
);

router.get(
  "/plans",
  validate(providerStatsQuerySchema),
  catchAsync(async (_req: Request, res: Response) => {
    res.json({
      status: "success",
      data: await listProviderBillingPlans(),
    });
  }),
);

router.get(
  "/reconciliation",
  validate(providerBillingInvoicesQuerySchema),
  catchAsync(async (req: Request, res: Response<PaymentReconciliationResponse>) => {
    const limit = Math.min(Math.max(Number(req.query.limit) || 250, 1), 500);

    res.json({
      status: "success",
      data: await listPaymentReconciliationRows({ limit }),
    });
  }),
);

router.patch(
  "/payments/:paymentId/refund",
  validate(providerPaymentRefundSchema),
  catchAsync(async (req: Request, res: Response<PaymentStatusResponse>) => {
    const payment = await requireProviderRefundablePayment(req.params.paymentId);
    const body = (req.body ?? {}) as Omit<PaymentRefundRequest, "payment_id">;
    const amount = getRefundAmount(payment, body.amount);
    const reason = normalizeRefundReason(body.reason);
    const providerRefund = await refundProviderPayment({
      provider: payment.provider,
      paymentId: payment.id,
      providerPaymentId: payment.provider_payment_id,
      amount,
      currency: payment.currency,
      reason,
    });

    const data = await markPaymentRefunded({
      paymentId: payment.id,
      refundAmount: amount,
      refundReason: reason,
      refundProviderId: providerRefund.provider_refund_id,
      refundPayload: providerRefund.rawPayload,
    });

    if (!data) {
      throw new AppError("Payment transaction not found", 404);
    }

    res.json({ status: "success", data });
  }),
);

export default router;
