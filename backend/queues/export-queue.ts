import { Queue } from "bullmq";
import redisClient, { redisAvailable } from "../redis";
import logger from "../utils/logger";

// Only create the queue if Redis is available
export const exportQueue = redisAvailable
  ? new Queue("exportQueue", { connection: redisClient })
  : null;

export async function scheduleWeeklyExports() {
  if (!exportQueue) {
    logger.warn("[Queue] exportQueue not initialized — Redis unavailable.");
    return;
  }
  
  // Weekly on Sunday at midnight UTC
  await exportQueue.add(
    "weekly-export",
    {},
    {
      repeat: { pattern: "0 0 * * 0" },
      jobId: "weekly-export-job", // prevents duplicate schedules
    }
  );
  logger.info("[Queue] Scheduled weekly data export cron job.");
}
