import { Queue } from "bullmq";
import redisClient, { redisAvailable } from "../redis";

// Only create the queue if Redis is available — otherwise fall back to direct send
export const emailQueue = redisAvailable
  ? new Queue("emailQueue", { connection: redisClient })
  : null;
