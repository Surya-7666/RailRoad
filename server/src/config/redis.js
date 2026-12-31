import Redis from 'ioredis';

/**
 * Shared Redis Client with Automatic In-Memory Fallback
 * - Uses REDIS_URL from server/.env (defaults to redis://127.0.0.1:6379)
 * - Never crashes the server if Redis is offline; transparently falls back to RAM Map
 */

const memoryFallbackStore = new Map();
const memoryRateWindow = [];

let redisClient = null;
let isRedisReady = false;
let loggedOfflineNotice = false;

const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

try {
  redisClient = new Redis(redisUrl, {
    maxRetriesPerRequest: 1,
    enableReadyCheck: true,
    lazyConnect: false,
    retryStrategy(times) {
      if (times > 3) {
        if (!loggedOfflineNotice) {
          loggedOfflineNotice = true;
          console.warn(
            '⚠️ Redis not reachable at ' +
              redisUrl +
              ' — using in-memory fallback cache (start Redis for persistent sub-second caching)'
          );
        }
        return null; // Stop retry spam; fallback handles everything cleanly
      }
      return Math.min(times * 500, 2000);
    }
  });

  redisClient.on('ready', () => {
    isRedisReady = true;
    loggedOfflineNotice = false;
    console.log('⚡ Connected to Redis cache (' + redisUrl + ')');
  });

  redisClient.on('close', () => {
    isRedisReady = false;
  });

  redisClient.on('error', () => {
    isRedisReady = false;
  });
} catch {
  isRedisReady = false;
}

export function getRedisStatus() {
  return isRedisReady;
}

export async function cacheGetJson(key) {
  if (isRedisReady && redisClient) {
    try {
      const raw = await redisClient.get(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      // Fall through to memory fallback
    }
  }

  const entry = memoryFallbackStore.get(key);
  if (!entry) return null;
  if (entry.expiresAt && Date.now() > entry.expiresAt) {
    memoryFallbackStore.delete(key);
    return null;
  }
  return entry.value;
}

export async function cacheSetJson(key, value, ttlSeconds = 300) {
  if (isRedisReady && redisClient) {
    try {
      await redisClient.set(key, JSON.stringify(value), 'EX', Math.max(1, Math.round(ttlSeconds)));
      return;
    } catch {
      // Fall through to memory fallback
    }
  }

  memoryFallbackStore.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000
  });
}

/**
 * Distributed sliding-window rate limiter backed by Redis Sorted Set
 * Keeps outgoing IRCTC calls strictly under maxPerWindow across server restarts
 */
export async function acquireSlidingWindowSlot({
  bucketKey = 'irctc:rate_window',
  maxPerWindow = 26,
  windowMs = 61000
}) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  while (true) {
    const now = Date.now();
    const windowStart = now - windowMs;

    if (isRedisReady && redisClient) {
      try {
        await redisClient.zremrangebyscore(bucketKey, 0, windowStart);
        const count = await redisClient.zcard(bucketKey);

        if (count < maxPerWindow) {
          const member = `${now}-${Math.random().toString(36).slice(2, 8)}`;
          await redisClient.zadd(bucketKey, now, member);
          await redisClient.pexpire(bucketKey, windowMs + 2000);
          return;
        }

        const oldest = await redisClient.zrange(bucketKey, 0, 0, 'WITHSCORES');
        const oldestScore = oldest && oldest.length >= 2 ? Number(oldest[1]) : now;
        const waitMs = Math.max(150, windowMs - (now - oldestScore) + 120);
        await sleep(waitMs);
        continue;
      } catch {
        // Fall back to in-memory window if Redis command fails
      }
    }

    while (memoryRateWindow.length > 0 && now - memoryRateWindow[0] >= windowMs) {
      memoryRateWindow.shift();
    }

    if (memoryRateWindow.length < maxPerWindow) {
      memoryRateWindow.push(Date.now());
      return;
    }

    const waitMs = Math.max(150, windowMs - (now - memoryRateWindow[0]) + 120);
    await sleep(waitMs);
  }
}