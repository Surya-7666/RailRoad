const requestLogs = new Map();

// Clean up expired entries every 5 minutes to prevent memory leaks
setInterval(() => {
  const now = Date.now();
  for (const [key, timestamps] of requestLogs.entries()) {
    const recent = timestamps.filter((ts) => now - ts < 15 * 60 * 1000);
    if (recent.length === 0) {
      requestLogs.delete(key);
    } else {
      requestLogs.set(key, recent);
    }
  }
}, 5 * 60 * 1000).unref();

export function createRateLimiter({ windowMs = 60 * 1000, maxRequests = 30, prefix = 'global' } = {}) {
  return (req, res, next) => {
    const identifier = req.user?.uid || req.ip || 'unknown';
    const key = `${prefix}:${identifier}`;
    const now = Date.now();
    const windowStart = now - windowMs;

    const existing = requestLogs.get(key) || [];
    const recentTimestamps = existing.filter((ts) => ts > windowStart);

    if (recentTimestamps.length >= maxRequests) {
      const retryAfterSec = Math.ceil((recentTimestamps[0] + windowMs - now) / 1000);
      res.setHeader('Retry-After', String(Math.max(retryAfterSec, 1)));
      return res.status(429).json({
        success: false,
        message: 'Too many requests. Please slow down and try again shortly.'
      });
    }

    recentTimestamps.push(now);
    requestLogs.set(key, recentTimestamps);
    return next();
  };
}

export const generalLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 100,
  prefix: 'general'
});

export const searchLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 25,
  prefix: 'search'
});