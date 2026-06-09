import { type Response, Router } from "express";
import config from "../../config";
import { processStripeWebhookEvent, verifyStripeSignature } from "../../services/billing/webhooks";
import { AppError, catchAsync } from "../../utils/error-handler";

interface RawBodyRequest {
  rawBody?: Buffer | string;
}

const router = Router();

router.post(
  "/webhook",
  catchAsync(
    async (
      req: RawBodyRequest & {
        body: unknown;
        headers: Record<string, string | string[] | undefined>;
      },
      res: Response,
    ) => {
      if (!config.stripeWebhookSecret) {
        throw new AppError("Stripe webhook secret is not configured.", 503);
      }

      const signatureHeader = req.headers["stripe-signature"];
      const signature = Array.isArray(signatureHeader) ? signatureHeader[0] : signatureHeader;
      if (!signature) {
        throw new AppError("Missing Stripe signature header.", 400);
      }

      const rawPayload =
        typeof req.rawBody === "string"
          ? req.rawBody
          : Buffer.isBuffer(req.rawBody)
            ? req.rawBody.toString("utf8")
            : JSON.stringify(req.body ?? {});

      const verified = verifyStripeSignature({
        payload: rawPayload,
        signatureHeader: signature,
        webhookSecret: config.stripeWebhookSecret,
      });

      if (!verified) {
        throw new AppError("Invalid Stripe webhook signature.", 400);
      }

      const event =
        typeof req.body === "string"
          ? (JSON.parse(req.body) as {
              id: string;
              type: string;
              data?: { object?: Record<string, unknown> };
            })
          : (req.body as { id: string; type: string; data?: { object?: Record<string, unknown> } });

      await processStripeWebhookEvent({
        event,
        rawPayload,
        signatureHeader: signature,
      });

      res.json({
        status: "success",
        received: true,
      });
    },
  ),
);

export default router;
