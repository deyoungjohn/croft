import { NextRequest, NextResponse } from "next/server";
import type { CustomWidgetCalloutTone, CustomWidgetLayout } from "@/lib/types";
import {
  attemptTimeoutMs,
  buildOpenRouterModelChain,
  computePerModelTimeoutMs,
  isFreeOpenRouterModel,
  OPENROUTER_DEFAULT_MODEL,
} from "@/lib/aiTimeout";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = OPENROUTER_DEFAULT_MODEL;

const RATE_LIMIT_MIN = 10;
const RATE_LIMIT_DAY = 50;
const ipHits = new Map<string, number[]>();

function getClientIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const dayAgo = now - 24 * 60 * 60 * 1000;
  const minAgo = now - 60 * 1000;
  const history = (ipHits.get(ip) || []).filter((t) => t > dayAgo);
  const lastMin = history.filter((t) => t > minAgo);
  if (lastMin.length >= RATE_LIMIT_MIN) {
    ipHits.set(ip, history);
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((lastMin[0] + 60_000 - now) / 1000)) };
  }
  if (history.length >= RATE_LIMIT_DAY) {
    ipHits.set(ip, history);
    return { allowed: false, retryAfterSec: Math.max(60, Math.ceil((history[0] + 24 * 60 * 60 * 1000 - now) / 1000)) };
  }
  history.push(now);
  ipHits.set(ip, history);
  return { allowed: true };
}

function isAllowedOrigin(req: NextRequest): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  const allowedHosts = new Set<string>(["croft.incepture.dev", "croft-mu.vercel.app"]);
  const reqHost = req.headers.get("host")?.split(":")[0]?.toLowerCase();
  if (reqHost) allowedHosts.add(reqHost);
  const origin = req.headers.get("origin") || req.headers.get("referer");
  if (!origin) return true;
  try {
    return allowedHosts.has(new URL(origin).hostname.toLowerCase());
  } catch {
    return false;
  }
}

const SYSTEM_PROMPT = `You are Croft Studio's no-code Community Widget architect for Gno.land.
Convert the user's plain-English request into a clean, reusable no-code widget that compiles into <= 512 bytes and publishes in 1 transaction with zero code or terminal.

ALWAYS respond with a single raw JSON object (no markdown fences, no commentary outside JSON):
{
  "reply": "1-2 concise sentences confirming what you built.",
  "widget": {
    "slug": "lowercase-kebab-3-to-24-chars",
    "title": "Widget Name (<= 60 chars)",
    "description": "One-line description for the Community Catalog (<= 120 chars)",
    "layout": "card" | "list" | "stats" | "callout",
    "calloutTone": "info" | "warning" | "alert",
    "headline": "Main heading inside the widget",
    "subtitle": "Optional concise 1-line subtitle",
    "items": ["Item 1", "Item 2", "Item 3"],
    "ctaLabel": "",
    "ctaUrl": ""
  }
}

RULES:
- Choose the best layout:
  * "stats": key metrics/numbers (format items as "Label | Value", e.g. "Uptime | 99.9%", "Members | 420")
  * "list": bulleted highlights, checklists, changelog items, rules
  * "card": structured key-value pairs ("Role | Maintainer", "Cadence | Weekly") or concise points
  * "callout": important notice, alert, or announcement banner (set "calloutTone" to "alert" for red/urgent/critical warnings, "warning" for amber/caution notices, or "info" for general announcements)
- Max 6 concise items; keep total combined content compact (well under 512 bytes).
- NEVER invent URLs. ONLY set "ctaUrl" (normalized to https://...) if the user explicitly provided a domain or URL. If the user asked for a CTA/button without giving a URL, set a concise "ctaLabel" (e.g. "Vote on Proposal") and leave "ctaUrl" as "".
- Slug must be 3-24 lowercase [a-z0-9-] characters (no leading/trailing hyphens).`;

function sanitizeSlug(raw: string, fallback: string): string {
  const s = (raw || fallback || "custom-widget")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  return s.length >= 3 ? s : `${s || "wid"}-box`.slice(0, 24);
}

function normalizeGroundedUrl(rawUrl: string, userContext: string): string {
  const s = (rawUrl || "").trim();
  if (!s) return "";
  const candidate = s.startsWith("https://")
    ? s
    : s.startsWith("http://")
      ? "https://" + s.slice(7)
      : /^[a-z0-9-]+(\.[a-z0-9-]+)+([/:?#].*)?$/i.test(s)
        ? "https://" + s
        : "";
  if (!candidate) return "";
  try {
    const host = new URL(candidate).hostname.toLowerCase();
    const lowerCtx = userContext.toLowerCase();
    const parts = host.split(".");
    const root = parts.length >= 2 ? parts.slice(-2).join(".") : host;
    if (!lowerCtx.includes(host) && !lowerCtx.includes(root)) {
      return "";
    }
    return candidate;
  } catch {
    return "";
  }
}

export async function POST(req: NextRequest) {
  if (!isAllowedOrigin(req)) {
    return NextResponse.json({ error: "Cross-origin requests are not permitted." }, { status: 403 });
  }
  const rl = checkRateLimit(getClientIp(req));
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many AI requests. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec || 60) } }
    );
  }
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "OpenRouter LLM is not configured on this deployment." },
      { status: 503 }
    );
  }

  let body: { prompt?: string; currentWidget?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }
  const prompt = (body.prompt || "").trim().slice(0, 1500);
  if (!prompt) {
    return NextResponse.json({ error: "Describe the widget you want to build." }, { status: 400 });
  }

  const userMsg = body.currentWidget
    ? `CURRENT WIDGET DRAFT:\n${JSON.stringify(body.currentWidget)}\n\nUSER REQUEST:\n${prompt}`
    : prompt;

  const startedAt = Date.now();
  const perModelTimeoutMs = computePerModelTimeoutMs(prompt, Boolean(body.currentWidget));
  const primaryModel = process.env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL;
  const models = buildOpenRouterModelChain(primaryModel, process.env.OPENROUTER_FALLBACK_MODEL);

  try {
    let parsed: Record<string, unknown> | null = null;
    for (let idx = 0; idx < models.length; idx++) {
      const model = models[idx];
      const hasPaidFallbackQueued =
        isFreeOpenRouterModel(model) &&
        models.slice(idx + 1).some((m) => !isFreeOpenRouterModel(m));
      const timeoutMs = attemptTimeoutMs(perModelTimeoutMs, startedAt, hasPaidFallbackQueued);
      if (timeoutMs <= 0) {
        if (hasPaidFallbackQueued) continue;
        break;
      }
      let res: Response;
      try {
        res = await fetch(OPENROUTER_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL || "https://croft.incepture.dev",
          "X-Title": "Croft Studio Widget Builder",
        },
        body: JSON.stringify(
          isFreeOpenRouterModel(model)
            ? {
                model,
                messages: [
                  { role: "system", content: SYSTEM_PROMPT },
                  { role: "user", content: userMsg },
                ],
                temperature: 0.3,
                max_tokens: 1200,
                reasoning: { exclude: true },
              }
            : {
                model,
                messages: [
                  { role: "system", content: SYSTEM_PROMPT },
                  { role: "user", content: userMsg },
                ],
                temperature: 0.3,
                max_tokens: 1200,
                response_format: { type: "json_object" },
              }
        ),
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (fetchErr) {
        console.error(`[generate-widget] Upstream error on ${model}:`, fetchErr instanceof Error ? fetchErr.message : fetchErr);
        continue;
      }
      if (!res.ok) {
        console.error(`[generate-widget] OpenRouter ${res.status} on ${model}`);
        continue;
      }
      const data = await res.json();
      const raw = String(data?.choices?.[0]?.message?.content || "").trim();
      const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
      const candidate = fenced?.[1]?.trim() || raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1);
      try {
        const obj = JSON.parse(candidate);
        if (obj && typeof obj === "object" && obj.widget) {
          parsed = obj as Record<string, unknown>;
          break;
        }
      } catch {
        // try next fallback
      }
    }

    if (!parsed || !parsed.widget || typeof parsed.widget !== "object") {
      return NextResponse.json(
        { error: "The AI widget builder is temporarily busy. Please try again." },
        { status: 502 }
      );
    }

    const w = parsed.widget as Record<string, unknown>;
    const rawLayout = String(w.layout || "card").toLowerCase();
    const layout: CustomWidgetLayout =
      rawLayout === "list" || rawLayout === "stats" || rawLayout === "callout" ? rawLayout : "card";
    const rawTone = String(w.calloutTone ?? w.tone ?? "").trim().toLowerCase();
    const calloutTone: CustomWidgetCalloutTone =
      rawTone === "alert" || rawTone === "warning" || rawTone === "info"
        ? rawTone
        : layout === "callout" && /\b(red|alert|critical|urgent|emergency|danger|outage)\b/i.test(prompt)
        ? "alert"
        : layout === "callout" && /\b(warn|warning|amber|yellow|caution|deprecated)\b/i.test(prompt)
        ? "warning"
        : "info";
    const title = String(w.title || "Custom Widget").trim().slice(0, 60);
    const slug = sanitizeSlug(String(w.slug || ""), title);
    const description = String(w.description || "Custom community widget").trim().slice(0, 120);
    const headline = String(w.headline || title).trim().slice(0, 80);
    const subtitle = String(w.subtitle || "").trim().slice(0, 140);
    const items = Array.isArray(w.items)
      ? w.items
          .map((x) => {
            const s = String(x || "").trim();
            const pipeIdx = s.indexOf("|");
            if (pipeIdx >= 0 && !s.startsWith("[")) {
              return `${s.slice(0, pipeIdx).trim()} | ${s.slice(pipeIdx + 1).trim()}`;
            }
            return s;
          })
          .filter(Boolean)
          .slice(0, 6)
      : [];
    const askedForCta = /\b(cta|link|button|url)\b/i.test(prompt);
    const ctaUrl = normalizeGroundedUrl(String(w.ctaUrl || ""), `${prompt}\n${JSON.stringify(body.currentWidget || "")}`);
    const rawCtaLabel = String(w.ctaLabel || "").trim().slice(0, 40);
    const ctaLabel = ctaUrl
      ? rawCtaLabel || "Open Link"
      : askedForCta
      ? rawCtaLabel || (/vote/i.test(prompt) ? "Vote Now" : "Open Link")
      : "";

    return NextResponse.json(
      {
        reply: (() => {
          const base = String(parsed.reply || `Built "${title}" (community.${slug}) and synced Live Preview.`).trim();
          if (askedForCta && !ctaUrl && !/cta url|https:\/\//i.test(base)) {
            return `${base} Add your https:// destination in CTA URL to enable the button.`;
          }
          return base;
        })(),
        widget: {
          slug,
          title,
          description,
          layout,
          calloutTone,
          headline,
          subtitle,
          items,
          ctaLabel,
          ctaUrl,
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[generate-widget] Upstream error:", err);
    return NextResponse.json(
      { error: "The AI widget builder is temporarily unavailable. Please try again." },
      { status: 502 }
    );
  }
}
