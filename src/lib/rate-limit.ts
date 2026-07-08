// Simple in-memory rate limiter for API routes
const store = new Map<string, { count: number; resetAt: number }>();

interface RateLimitOptions {
  windowMs?: number; // time window in ms (default 60000 = 1 min)
  maxRequests?: number; // max requests per window (default 60)
}

export function rateLimit(options: RateLimitOptions = {}) {
  const { windowMs = 60000, maxRequests = 60 } = options;

  return function checkLimit(identifier: string): { allowed: boolean; retryAfterMs: number } {
    const now = Date.now();
    const entry = store.get(identifier);

    if (!entry || now > entry.resetAt) {
      store.set(identifier, { count: 1, resetAt: now + windowMs });
      return { allowed: true, retryAfterMs: 0 };
    }

    if (entry.count >= maxRequests) {
      return { allowed: false, retryAfterMs: entry.resetAt - now };
    }

    entry.count++;
    return { allowed: true, retryAfterMs: 0 };
  };
}

// Cleanup old entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    if (now > entry.resetAt) {
      store.delete(key);
    }
  }
}, 300000);

// Auth-specific stricter limiter
export const authRateLimit = rateLimit({ windowMs: 60000, maxRequests: 10 });
// General API limiter
export const apiRateLimit = rateLimit({ windowMs: 60000, maxRequests: 120 });