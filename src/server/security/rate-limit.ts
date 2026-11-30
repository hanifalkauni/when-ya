import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAtMs: number;
}

const MEMORY_WINDOW_MS = 15 * 60 * 1000;
const MEMORY_MAX_REQUESTS = 10;

const memoryHits = new Map<string, number[]>();

let upstashLimiter: Ratelimit | null = null;

function getUpstashLimiter(): Ratelimit | null {
  if (upstashLimiter) return upstashLimiter;
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;

  const redis = new Redis({ url, token });
  upstashLimiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(MEMORY_MAX_REQUESTS, '15 m'),
    prefix: 'when-ya:partner-pin',
  });
  return upstashLimiter;
}

export async function checkPartnerPasscodeRateLimit(key: string): Promise<RateLimitResult> {
  const limiter = getUpstashLimiter();
  if (limiter) {
    const res = await limiter.limit(key);
    return {
      allowed: res.success,
      remaining: res.remaining,
      resetAtMs: res.reset,
    };
  }

  const now = Date.now();
  const cutoff = now - MEMORY_WINDOW_MS;
  const existing = (memoryHits.get(key) ?? []).filter((ts) => ts > cutoff);

  if (existing.length >= MEMORY_MAX_REQUESTS) {
    const oldest = existing[0] ?? now;
    memoryHits.set(key, existing);
    return {
      allowed: false,
      remaining: 0,
      resetAtMs: oldest + MEMORY_WINDOW_MS,
    };
  }

  existing.push(now);
  memoryHits.set(key, existing);
  return {
    allowed: true,
    remaining: MEMORY_MAX_REQUESTS - existing.length,
    resetAtMs: now + MEMORY_WINDOW_MS,
  };
}
