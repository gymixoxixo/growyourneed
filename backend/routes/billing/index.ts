import { Router } from "express";
import stripeWebhookRouter from "./stripe-webhook";
import paymentWebhooksRouter from "./webhooks";

const router = Router();

router.use("/stripe", stripeWebhookRouter);
router.use("/webhooks", paymentWebhooksRouter);

export default router;
