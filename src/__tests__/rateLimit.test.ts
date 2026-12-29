import { describe, it, expect, beforeEach } from "vitest";
import { checkRateLimit, resetRateLimitBuckets } from "@/backend/lib/rateLimit";

describe("rateLimit", () => {
  beforeEach(() => {
    resetRateLimitBuckets();
  });

  it("allows requests up to limit and blocks extra requests within the window", () => {
    const t0 = 1_000_000;
    expect(checkRateLimit("ai-trace", "1.2.3.4", 2, 60_000, t0)).toEqual({
      allowed: true,
      remaining: 1,
      retryAfterSeconds: 0,
    });
    expect(checkRateLimit("ai-trace", "1.2.3.4", 2, 60_000, t0 + 1000)).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });
    const blocked = checkRateLimit("ai-trace", "1.2.3.4", 2, 60_000, t0 + 2000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(58);
  });

  it("resets allowance after window expires and isolates IPs and buckets", () => {
    const t0 = 1_000_000;
    expect(checkRateLimit("ai-trace", "1.2.3.4", 1, 10_000, t0).allowed).toBe(true);
    expect(checkRateLimit("ai-trace", "1.2.3.4", 1, 10_000, t0 + 100).allowed).toBe(false);
    expect(checkRateLimit("ai-trace", "5.6.7.8", 1, 10_000, t0 + 100).allowed).toBe(true);
    expect(checkRateLimit("execute", "1.2.3.4", 1, 10_000, t0 + 100).allowed).toBe(true);
    expect(checkRateLimit("ai-trace", "1.2.3.4", 1, 10_000, t0 + 10_001).allowed).toBe(true);
  });
});
