import { ApiError } from './http';

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

export const RATE_LIMITS = {
  auth: { windowMs: 60_000, maxRequests: 20 },
  authStrict: { windowMs: 15 * 60_000, maxRequests: 15 },
  taskCreate: { windowMs: 60_000, maxRequests: 10 },
  message: { windowMs: 60_000, maxRequests: 40 },
  upload: { windowMs: 60_000, maxRequests: 20 },
  payment: { windowMs: 60_000, maxRequests: 15 },
  report: { windowMs: 60_000, maxRequests: 10 },
  surprise: { windowMs: 60_000, maxRequests: 60 },
  general: { windowMs: 60_000, maxRequests: 120 },
} as const;

export function checkRateLimit(key: string, config: RateLimitConfig): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const cutoff = now - config.windowMs;
  let bucket = buckets.get(key);
  if (!bucket) {
    bucket = { timestamps: [] };
    buckets.set(key, bucket);
  }
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= config.maxRequests) {
    const oldest = bucket.timestamps[0] ?? now;
    return { allowed: false, remaining: 0, resetAt: oldest + config.windowMs };
  }

  bucket.timestamps.push(now);
  // Periodic light cleanup so memory stays bounded
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      if (v.timestamps.every((t) => t <= cutoff)) buckets.delete(k);
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, config.maxRequests - bucket.timestamps.length),
    resetAt: now + config.windowMs,
  };
}

export function enforceRateLimit(key: string, config: RateLimitConfig): void {
  const res = checkRateLimit(key, config);
  if (!res.allowed) {
    throw new ApiError(429, 'RATE_LIMITED', 'Whoa, slow down! Too many requests. Try again shortly.');
  }
}

export function clearRateLimitsForTests(): void {
  buckets.clear();
}
