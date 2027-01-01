import { cacheGetJson, cacheSetJson } from '../../config/redis.js';

/**
 * Two-Tier Stale-While-Revalidate (SWR) Route Cache (L1 Memory + L2 Upstash Redis)
 * - L1 Memory Hot Window: 45 seconds (<0.1ms zero-network hit for traffic bursts)
 * - L2 Redis Fresh Window: 5 minutes (<20ms response)
 * - L2 Redis Stale Window: up to 20 minutes (returns cached routes immediately while refreshing in background)
 * - Singleflight Coalescing: deduplicates simultaneous cache misses for the same corridor
 */

const L1_FRESH_TTL_MS = 45 * 1000;
const L1_MAX_ENTRIES = 250;
const FRESH_TTL_MS = 5 * 60 * 1000;
const STALE_MAX_SECONDS = 20 * 60;

const l1MemoryCache = new Map();
const inFlightRefreshes = new Map();

function getL1Entry(cacheKey, now, ttlMs = L1_FRESH_TTL_MS) {
  const entry = l1MemoryCache.get(cacheKey);
  if (!entry) return null;
  if (now - entry.updatedAt >= ttlMs) {
    l1MemoryCache.delete(cacheKey);
    return null;
  }
  return entry.payload;
}

function setL1Entry(cacheKey, payload, updatedAt = Date.now()) {
  if (l1MemoryCache.has(cacheKey)) {
    l1MemoryCache.delete(cacheKey);
  } else if (l1MemoryCache.size >= L1_MAX_ENTRIES) {
    const oldestKey = l1MemoryCache.keys().next().value;
    if (oldestKey !== undefined) {
      l1MemoryCache.delete(oldestKey);
    }
  }
  l1MemoryCache.set(cacheKey, { payload, updatedAt });
}

export async function getOrCoalesceCache({
  cacheKey,
  l1TtlMs = L1_FRESH_TTL_MS,
  freshTtlMs = FRESH_TTL_MS,
  staleMaxSeconds = STALE_MAX_SECONDS,
  fetcher
}) {
  const now = Date.now();

  // 1. L1 in-memory burst hit (<0.1ms, zero Redis network call)
  const l1Payload = getL1Entry(cacheKey, now, l1TtlMs);
  if (l1Payload) {
    return {
      ...l1Payload,
      cacheStatus: 'MEMORY_HIT_FRESH'
    };
  }

  // 2. L2 Upstash Redis lookup
  const cachedEnvelope = await cacheGetJson(cacheKey);

  if (cachedEnvelope && cachedEnvelope.payload) {
    const updatedAt = cachedEnvelope.updatedAt || now;
    const ageMs = now - updatedAt;

    // 2a. Fresh Redis hit
    if (ageMs < freshTtlMs) {
      setL1Entry(cacheKey, cachedEnvelope.payload, updatedAt);
      return {
        ...cachedEnvelope.payload,
        cacheStatus: 'REDIS_HIT_FRESH'
      };
    }

    // 2b. Stale Redis hit: serve immediately & refresh silently in background
    setL1Entry(cacheKey, cachedEnvelope.payload, now);

    if (!inFlightRefreshes.has(cacheKey)) {
      const refreshPromise = (async () => {
        try {
          const freshData = await fetcher();
          const savedAt = Date.now();
          setL1Entry(cacheKey, freshData, savedAt);
          await cacheSetJson(
            cacheKey,
            { payload: freshData, updatedAt: savedAt },
            staleMaxSeconds
          );
          return freshData;
        } catch {
          // Keep stale entry if background refresh fails
          return cachedEnvelope.payload;
        } finally {
          inFlightRefreshes.delete(cacheKey);
        }
      })();
      inFlightRefreshes.set(cacheKey, refreshPromise);
    }

    return {
      ...cachedEnvelope.payload,
      cacheStatus: 'REDIS_HIT_STALE_REFRESHING'
    };
  }

  // 3. Cache miss with Singleflight request coalescing
  if (inFlightRefreshes.has(cacheKey)) {
    const coalescedData = await inFlightRefreshes.get(cacheKey);
    return {
      ...coalescedData,
      cacheStatus: 'COALESCED_LIVE'
    };
  }

  const fetchPromise = (async () => {
    try {
      const freshData = await fetcher();
      const savedAt = Date.now();
      setL1Entry(cacheKey, freshData, savedAt);
      await cacheSetJson(
        cacheKey,
        { payload: freshData, updatedAt: savedAt },
        staleMaxSeconds
      );
      return freshData;
    } finally {
      inFlightRefreshes.delete(cacheKey);
    }
  })();

  inFlightRefreshes.set(cacheKey, fetchPromise);
  const result = await fetchPromise;

  return {
    ...result,
    cacheStatus: 'LIVE_FETCH'
  };
}

export async function getWithSwrCache({ origin, destination, travelDate, fetcher }) {
  const from = String(origin || '').trim().toUpperCase();
  const to = String(destination || '').trim().toUpperCase();
  const date = String(travelDate || '').trim();
  const cacheKey = `railroad:route:${from}:${to}:${date}`;

  return getOrCoalesceCache({
    cacheKey,
    fetcher
  });
}