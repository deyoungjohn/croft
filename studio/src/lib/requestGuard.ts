import type { NextRequest } from "next/server";

/**
 * Extract client IP preferring trusted proxy headers (Vercel/reverse-proxy)
 * over client-spoofable leftmost x-forwarded-for entries.
 */
export function getClientIp(req: NextRequest): string {
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const vercelF = req.headers.get("x-vercel-forwarded-for");
  if (vercelF) {
    const first = vercelF.split(",")[0]?.trim();
    if (first) return first;
  }

  const cfIp = req.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }

  return "unknown";
}

/**
 * Enforce same-origin / allowlisted Origin or Referer in production.
 * Rejects requests with missing Origin and Referer in production to prevent
 * cross-site or direct script abuse of costly AI routes.
 */
export function isAllowedOrigin(req: NextRequest): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  const allowedHosts = new Set<string>([
    "croft.incepture.dev",
    "croft-mu.vercel.app",
  ]);
  const reqHost = req.headers.get("host")?.split(":")[0]?.toLowerCase();
  if (reqHost) allowedHosts.add(reqHost);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (siteUrl) {
    try {
      allowedHosts.add(new URL(siteUrl).hostname.toLowerCase());
    } catch {
      // ignore invalid env URL
    }
  }
  const origin = req.headers.get("origin") || req.headers.get("referer");
  if (!origin) return false;
  try {
    const host = new URL(origin).hostname.toLowerCase();
    return allowedHosts.has(host);
  } catch {
    return false;
  }
}

export interface RateLimiterOptions {
  perMin: number;
  perDay?: number;
  maxKeys?: number;
}

export function createRateLimiter(opts: RateLimiterOptions) {
  const ipHits = new Map<string, number[]>();
  const maxKeys = opts.maxKeys ?? 2000;
  const perDay = opts.perDay ?? 0;

  return function checkRateLimit(ip: string): {
    allowed: boolean;
    retryAfterSec?: number;
  } {
    const now = Date.now();
    const minAgo = now - 60_000;
    const windowAgo = perDay > 0 ? now - 24 * 60 * 60 * 1000 : minAgo;

    const history = (ipHits.get(ip) || []).filter((t) => t > windowAgo);
    const lastMin = history.filter((t) => t > minAgo);

    if (lastMin.length >= opts.perMin) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((lastMin[0] + 60_000 - now) / 1000)
      );
      ipHits.set(ip, history);
      return { allowed: false, retryAfterSec };
    }

    if (perDay > 0 && history.length >= perDay) {
      const retryAfterSec = Math.max(
        60,
        Math.ceil((history[0] + 24 * 60 * 60 * 1000 - now) / 1000)
      );
      ipHits.set(ip, history);
      return { allowed: false, retryAfterSec };
    }

    history.push(now);
    ipHits.set(ip, history);

    if (ipHits.size > maxKeys) {
      for (const [k, v] of ipHits.entries()) {
        if (v.length === 0 || v[v.length - 1] <= windowAgo) {
          ipHits.delete(k);
        }
      }
    }

    return { allowed: true };
  };
}
