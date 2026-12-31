/**
 * Singleflight Request Coalescer
 * Prevents duplicate concurrent execution when multiple identical requests arrive at the same time.
 */

const inFlightRequests = new Map();

export async function runSingleflight(key, fn) {
  if (inFlightRequests.has(key)) {
    return inFlightRequests.get(key);
  }

  const promise = (async () => {
    try {
      return await fn();
    } finally {
      inFlightRequests.delete(key);
    }
  })();

  inFlightRequests.set(key, promise);
  return promise;
}