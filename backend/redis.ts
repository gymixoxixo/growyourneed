import Redis from 'ioredis';
import config from './config';

// Flag: is Redis actually reachable?
export let redisAvailable = false;

// Create Redis client but DON'T let it crash the process when unavailable.
const redisClient = new Redis(config.redisUrl, {
  maxRetriesPerRequest: null, // Required by bullmq
  enableReadyCheck: false,
  lazyConnect: true,          // Don't connect until explicitly told to
  retryStrategy(times) {
    // Give up after 3 retries in dev — don't flood logs
    if (times > 3) return undefined; // null would stop retries; undefined uses default
    return Math.min(times * 500, 3000);
  },
});

redisClient.on('error', (err) => {
  if (redisAvailable) {
    // Only log once when we transition from up → down
    console.warn('[Redis] Connection lost — falling back to in-memory stores:', err.message);
    redisAvailable = false;
  }
});

redisClient.on('ready', () => {
  redisAvailable = true;
  console.info('[Redis] Connected — distributed stores active.');
});

// Attempt a non-blocking connect; swallow the error so the server starts anyway.
redisClient.connect().catch((err: Error) => {
  console.warn('[Redis] Not available — running without Redis (in-memory fallback):', err.message);
  redisAvailable = false;
});

export default redisClient;
