import { Router } from "express";
import stripeWebhookRouter from "./stripe-webhook";

const router = Router();

router.use("/stripe", stripeWebhookRouter);

export default router;
