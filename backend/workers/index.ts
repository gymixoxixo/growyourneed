import * as Sentry from "@sentry/node";
import { Worker } from "bullmq";
import redisClient, { redisAvailable } from "../redis";
import { _sendEmailNow } from "../utils/email";
import logger from "../utils/logger";

// Only start the worker if Redis is reachable — BullMQ requires it
export const emailWorker = redisAvailable
  ? new Worker(
      "emailQueue",
      async (job) => {
        switch (job.name) {
          case "sendEmail": {
            const { to, subject, html, text } = job.data;
            await _sendEmailNow({ to, subject, html, text });
            break;
          }
          default:
            logger.warn(`[Worker] Unknown job name: ${job.name}`);
        }
      },
      {
        connection: redisClient,
        concurrency: 5,
      },
    )
  : null;

if (emailWorker) {
  emailWorker.on("failed", (job, err) => {
    logger.error(`[Worker] Job ${job?.id} failed: ${err.message}`, { err });
    Sentry.captureException(err, { tags: { jobName: job?.name, jobId: job?.id } });
  });

  emailWorker.on("completed", (job) => {
    logger.info(`[Worker] Job ${job?.id} completed successfully.`);
  });

  logger.info("[Worker] Background email worker initialized (Redis active).");
} else {
  logger.warn(
    "[Worker] Redis unavailable — email worker skipped. Emails will be sent synchronously.",
  );
}
