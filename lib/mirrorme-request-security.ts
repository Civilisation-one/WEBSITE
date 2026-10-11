import { createHash } from "node:crypto";

export type RateLimitResult = "allowed" | "limited" | "unavailable";

const WINDOW_SECONDS = 60;
const LIMIT = 10;
const localWindows = new Map<string, { count: number; resetAt: number }>();

function hashKey(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

/**
 * Production rate limiting is distributed and fail-closed. The local map is
 * only for development/test and must never be treated as a production control.
 */
export async function consumeMirrorMeRateLimit(
  identity: string,
  options: { fetchImpl?: typeof fetch; now?: number; production?: boolean } = {},
): Promise<RateLimitResult> {
  const now = options.now ?? Date.now();
  const production = options.production ?? process.env.NODE_ENV === "production";
  const url = process.env.UPSTASH_REDIS_REST_URL?.replace(/\/$/, "");
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (url && token) {
    try {
      const redisUrl = new URL(url);
      if (redisUrl.protocol !== "https:" || redisUrl.username || redisUrl.password || redisUrl.hash) {
        return "unavailable";
      }
      const response = await (options.fetchImpl ?? fetch)(redisUrl.toString(), {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify([
          "EVAL",
          "local count = redis.call('INCR', KEYS[1]); if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]); end; return count",
          "1",
          `mirrorme:rate:v1:${hashKey(identity)}`,
          String(WINDOW_SECONDS),
        ]),
        cache: "no-store",
        redirect: "error",
      });
      if (!response.ok) return "unavailable";
      const payload = await response.json() as { result?: unknown; error?: unknown };
      if (payload.error || typeof payload.result !== "number") return "unavailable";
      return payload.result > LIMIT ? "limited" : "allowed";
    } catch {
      return "unavailable";
    }
  }

  if (production) return "unavailable";

  const key = hashKey(identity);
  const existing = localWindows.get(key);
  if (!existing || existing.resetAt <= now) {
    localWindows.set(key, { count: 1, resetAt: now + WINDOW_SECONDS * 1000 });
    return "allowed";
  }
  existing.count += 1;
  return existing.count > LIMIT ? "limited" : "allowed";
}

export function resetLocalMirrorMeRateLimitsForTests() {
  localWindows.clear();
}
