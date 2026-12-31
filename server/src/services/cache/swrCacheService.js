import { cacheGetJson, cacheSetJson } from '../../config/redis.js';

/**
 * Stale-While-Revalidate (SWR) Route Cache backed by Redis
 * - Fresh window: 5 minutes (instant <20ms response)
 * - Stale window: up to 20 minutes (returns cached routes immediately while refreshing in background)
 */

const FRESH_TTL_MS = 5 * 60 * 1000;
const STALE_MAX_SECONDS = 20 * 60;
const inFlightRefreshes = new Map();

export async function getWithSwrCache({ origin, destination, travelDate, fetcher }) {
  const from = String(origin || '').trim().toUpperCase();
  const to = String(destination || '').trim().toUpperCase();
  const date = String(travelDate || '').trim();
  const cacheKey = `railroad:route:${from}:${to}:${date}`;

  const cachedEnvelope = await cacheGetJson(cacheKey);
  const now = Date.now();

  if (cachedEnvelope && cachedEnvelope.payload) {
    const ageMs = now - (cachedEnvelope.updatedAt || 0);

    // 1. Fresh hit: return in < 20ms
    if (ageMs < FRESH_TTL_MS) {
      return {
        ...cachedEnvelope.payload,
        cacheStatus: 'REDIS_HIT_FRESH'
      };
    }

    // 2. Stale hit: return immediately and refresh silently in background
    if (!inFlightRefreshes.has(cacheKey)) {
      const refreshPromise = (async () => {
        try {
          const freshData = await fetcher();
          await cacheSetJson(
            cacheKey,
            { payload: freshData, updatedAt: Date.now() },
            STALE_MAX_SECONDS
          );
        } catch {
          // Keep stale entry if background refresh fails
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

  // 3. Cache miss (or duplicate simultaneous request coalescing)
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
      await cacheSetJson(
        cacheKey,
        { payload: freshData, updatedAt: Date.now() },
        STALE_MAX_SECONDS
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