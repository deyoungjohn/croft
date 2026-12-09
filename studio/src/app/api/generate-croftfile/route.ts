import { NextRequest, NextResponse } from "next/server";
import {
  compileCroftfile,
  parseCroftfile,
  slugify,
  validateStudioPage,
} from "@/lib/croftfile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "openrouter/free";
const RESERVED_SLUGS = new Set([
  "start",
  "build",
  "catalog",
  "metrics",
  "edit",
  "source",
  "dir",
]);

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

interface LLMResult {
  reply?: string;
  slug?: string;
  croftfile?: string;
  followups?: string[];
}

const SYSTEM_PROMPT = `You are Croft Studio's on-chain page architect for Gno.land (gnoweb).
Your job is to decode the user's intent and produce a complete, valid Croftfile plus helpful follow-up suggestions.

ALWAYS respond with a single valid JSON object (no markdown fences, no commentary outside JSON):
{
  "reply": "1-2 concise sentences summarizing what you created or updated, or answering the user's question.",
  "slug": "lowercase-url-slug",
  "croftfile": "title: ...\\ntype: ...\\n...",
  "followups": ["Short follow-up prompt 1", "Short follow-up prompt 2", "Short follow-up prompt 3"]
}

RULES FOR SLUG:
- 3 to 40 chars, lowercase letters, digits, '-' or '_', never starting/ending with '-'.
- Never use reserved slugs: start, build, catalog, metrics, edit, source, dir.
- Derive a clean slug from the page title (e.g. "berlin-gno-meetup").

RULES FOR CROFTFILE (strictly validated on-chain, <= 4096 bytes total, <= 12 widgets, <= 512 bytes per widget):
Header keys (one per line):
- title: Required, <= 80 chars.
- type: community | event | project | campaign | portfolio
- tags: optional, up to 5 comma-separated lowercase [a-z0-9-] tags (no spaces inside a tag)
- theme: ember | oak | moss
- icon: optional single emoji (e.g. 📅 or 🚀)
- avatar: ONLY for portfolio pages; one of: mike, daniel, marcus, leo, david, maya, jenny, sofia, clara, zara, default. Omit for non-portfolio pages.
- buttons: filled | outline
- accent: green | blue | amber | coral | purple | neutral
- cards: cards | compact
- NEVER emit "cover:" and NEVER use "img=" in hero. Croft is zero-external-hosting.

Widgets (each line: "widget: <kind> | <cfg>" or "widget: <kind>"):
Only "callout" and "code" may repeat; every other widget kind can appear at most ONCE per page.
- hero: Headline :: Subheadline :: badge=Badge Text :: CTA Label=https://valid-domain.com (optional badge/CTA; never img=)
- bio: Concise intro paragraph (no newlines)
- links: Label=https://domain.com ; Label 2=https://domain2.com (1-8 links, real https:// URLs or /r/nym-croft001/...)
- schedule: 18:00 Doors & Welcome ; 19:00 Talks & Demos || General Admission (Free) (EVERY session MUST start with 24h HH:MM + space + title)
- rsvp: cap=50 ; title=Event RSVP (cap 1-500, title <= 100 chars)
- poll: Poll question? :: Option 1 ; Option 2 ; Option 3 (2-5 options, question <= 140 chars, each option <= 60 chars)
- roadmap: [done] Milestone 1 ; [active] Milestone 2 ; [goal] Milestone 3 (statuses: done, active, goal, planned; max 10)
- faq: Question 1? :: Answer 1 ; Question 2? :: Answer 2
- services: Item Title :: Short description ; Item 2 :: Short description
- showcase: Work Title=https://domain.com | live | Short description ; Work 2=/r/nym-croft001/croft/v0 | beta | Desc
- experience: Role :: Organization :: 2025 ; Award :: Event :: 2026
- callout: info :: Message (style must be info, tip, or warning)
- code: gno :: func Render(path string) string { return "hi" }
- feed: (leave config empty: "widget: feed")
- guestbook: max=200 (20-280)
- donate: amounts=1,5,10 ; goal=100 ; label=Support this campaign (amounts 0.1-100, max 3; goal 0.1-100000; label <= 60 chars)
- tipjar: amounts=1,5,10 ; label=Support my work (amounts 0.1-100, max 3; label <= 60 chars)

BEHAVIOR:
- Write authentic, specific copy tailored to the user's topic, city, dates, or goals (never echo the raw prompt verbatim as the bio or title).
- On follow-up messages, modify the existing Croftfile rather than discarding prior work unless the user asks to start over.
- Always include 2-3 concrete, helpful follow-up suggestions in "followups" (e.g., adding a missing widget, adjusting capacity/goal, changing theme/accent, or refining copy).
- Never invent fake personal wallet addresses (do not emit beneficiary= unless the user explicitly provides a 40-char g1... address).`;

function extractJsonObject(raw: string): LLMResult | null {
  const trimmed = raw.trim();
  const candidates: string[] = [trimmed];

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    candidates.unshift(fenced[1].trim());
  }

  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === "object") {
        return parsed as LLMResult;
      }
    } catch {
      // Try next candidate
    }
  }
  return null;
}

function sanitizeSlug(rawSlug: string | undefined, fallbackTitle: string): string {
  let s = slugify(rawSlug || "") || slugify(fallbackTitle) || "croft-page";
  if (s.length < 3) s = `${s}-page`;
  if (RESERVED_SLUGS.has(s)) s = `${s}-space`;
  return s.slice(0, 40);
}

async function callOpenRouter(
  apiKey: string,
  model: string,
  messages: { role: "system" | "user" | "assistant"; content: string }[]
): Promise<{ content: string; modelUsed: string }> {
  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL || "https://croft.incepture.dev",
      "X-Title": "Croft Studio",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.4,
      max_tokens: 1800,
    }),
    cache: "no-store",
  });

  const bodyText = await res.text();
  if (!res.ok) {
    let detail = `OpenRouter error (${res.status})`;
    try {
      const errJson = JSON.parse(bodyText);
      const msg = errJson?.error?.message || errJson?.message;
      if (msg) detail = `OpenRouter (${res.status}): ${msg}`;
    } catch {
      // keep default detail
    }
    throw new Error(detail);
  }

  const data = JSON.parse(bodyText);
  const content: string = data?.choices?.[0]?.message?.content || "";
  const modelUsed: string = data?.model || model;
  if (!content.trim()) {
    throw new Error("OpenRouter returned an empty response. Try again.");
  }
  return { content, modelUsed };
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "OpenRouter LLM is not configured on this deployment yet. Add OPENROUTER_API_KEY to Vercel Environment Variables (or studio/.env.local) — free models work out of the box with openrouter/free.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  let body: {
    messages?: ChatTurn[];
    currentCroftfile?: string;
    currentSlug?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  const trimmedHistory: ChatTurn[] = rawMessages
    .filter(
      (m): m is ChatTurn =>
        Boolean(m) &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0
    )
    .slice(-12)
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, 2000) }));

  if (trimmedHistory.length === 0) {
    return NextResponse.json(
      { error: "Enter a prompt describing the Croft page you want to build." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const model = process.env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL;
  const currentCf = typeof body.currentCroftfile === "string" ? body.currentCroftfile.trim() : "";
  const currentSlug = typeof body.currentSlug === "string" ? body.currentSlug.trim() : "";

  const contextBlock = currentCf
    ? `\n\nCURRENT PAGE IN STUDIO (slug: "${currentSlug || "unset"}"):\n\`\`\`\n${currentCf.slice(0, 4200)}\n\`\`\`\nIf the user asks to refine, add, or change something, update this Croftfile while keeping the rest intact. If they ask for a brand-new unrelated page, replace it cleanly.`
    : "";

  const llmMessages: { role: "system" | "user" | "assistant"; content: string }[] = [
    { role: "system", content: SYSTEM_PROMPT + contextBlock },
    ...trimmedHistory,
  ];

  try {
    let { content, modelUsed } = await callOpenRouter(apiKey, model, llmMessages);
    let parsedJson = extractJsonObject(content);

    // If the model failed to return valid JSON on pass 1, request one strict JSON repair pass
    if (!parsedJson || !parsedJson.croftfile) {
      const repair = await callOpenRouter(apiKey, model, [
        ...llmMessages,
        { role: "assistant", content },
        {
          role: "user",
          content:
            "Your previous response was not a valid JSON object containing a `croftfile` field. Return ONLY a raw JSON object with keys: reply, slug, croftfile, followups.",
        },
      ]);
      content = repair.content;
      modelUsed = repair.modelUsed;
      parsedJson = extractJsonObject(content);
    }

    if (!parsedJson || typeof parsedJson.croftfile !== "string" || !parsedJson.croftfile.trim()) {
      return NextResponse.json(
        {
          error:
            "The model did not return a valid Croftfile JSON payload. Please try rephrasing or retrying.",
        },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    const buildAndValidate = (candidate: LLMResult) => {
      const rawCf = (candidate.croftfile || "").trim();
      const provisional = parseCroftfile(rawCf, currentSlug || "croft-page");
      provisional.cover = ""; // enforce zero-external-hosting invariant
      provisional.slug = sanitizeSlug(candidate.slug || currentSlug, provisional.title);
      const errors = validateStudioPage(provisional);
      return { page: provisional, errors };
    };

    let checked = buildAndValidate(parsedJson);

    // Automatic 1-pass validation self-repair if any on-chain Croftfile rule failed
    if (checked.errors.length > 0) {
      const repair = await callOpenRouter(apiKey, model, [
        ...llmMessages,
        { role: "assistant", content },
        {
          role: "user",
          content: `The Croftfile failed Croft on-chain validation with these errors:\n- ${checked.errors.join(
            "\n- "
          )}\nFix every error and return ONLY the corrected raw JSON object (reply, slug, croftfile, followups).`,
        },
      ]);
      modelUsed = repair.modelUsed;
      const repairedJson = extractJsonObject(repair.content);
      if (repairedJson?.croftfile) {
        const rechecked = buildAndValidate(repairedJson);
        if (rechecked.errors.length <= checked.errors.length) {
          parsedJson = repairedJson;
          checked = rechecked;
        }
      }
    }

    const followups = Array.isArray(parsedJson.followups)
      ? parsedJson.followups
          .filter((f): f is string => typeof f === "string" && f.trim().length > 0)
          .map((f) => f.trim().slice(0, 120))
          .slice(0, 4)
      : [];

    return NextResponse.json(
      {
        reply:
          parsedJson.reply?.trim() ||
          `Built "${checked.page.title}" with ${checked.page.slots.length} widgets.`,
        slug: checked.page.slug,
        croftfile: compileCroftfile(checked.page),
        page: checked.page,
        followups,
        warnings: checked.errors,
        model: modelUsed,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to reach OpenRouter. Check your connection and try again.",
      },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
