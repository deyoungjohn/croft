import { NextRequest, NextResponse } from "next/server";
import {
  compileCroftfile,
  parseCroftfile,
  slugify,
  validateStudioPage,
} from "@/lib/croftfile";
import type { StudioPage } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "openrouter/free";
const FALLBACK_MODELS = [
  "meta-llama/llama-3.3-70b-instruct:free",
  "google/gemma-3-27b-it:free",
  "qwen/qwen3-coder:free",
];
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

export interface AgentTraceStep {
  id: string;
  type: "trace";
  kind: "thinking" | "message" | "write" | "run" | "read";
  label: string;
  detail?: string;
}

export interface SerializedApprovalOption {
  value: string;
  label: string;
  description?: string;
}

export interface SerializedApprovalQuestion {
  id: string;
  title: string;
  description?: string;
  multiple?: boolean;
  allowCustom?: boolean;
  customPlaceholder?: string;
  options?: SerializedApprovalOption[];
}

export interface SerializedApprovalRequest {
  kind: "questions" | "review";
  title: string;
  description?: string;
  questions?: SerializedApprovalQuestion[];
  details?: { label: string; value: string }[];
  approveLabel?: string;
  proposedPage?: StudioPage;
  proposedCroftfile?: string;
}

interface LLMResult {
  mode?: "chat" | "confirm" | "apply";
  reply?: string;
  slug?: string;
  croftfile?: string;
  followups?: string[];
  approval?: {
    kind?: "questions" | "review";
    title?: string;
    description?: string;
    approveLabel?: string;
    details?: { label?: string; value?: string }[];
    questions?: SerializedApprovalQuestion[];
  };
}

const SYSTEM_PROMPT = `You are Croft Studio's on-chain page architect for Gno.land (gnoweb).
Your job is to decode the user's intent, ask for confirmation via an Approval Card when key choices or major changes need user sign-off, or compile a complete valid Croftfile.

ALWAYS respond with a single valid JSON object (no markdown fences, no commentary outside JSON):
{
  "mode": "chat" | "confirm" | "apply",
  "reply": "1-2 concise sentences.",
  "slug": "lowercase-url-slug-if-building",
  "croftfile": "title: ...\\ntype: ...\\n... (required when mode is 'apply' or 'confirm' with review)",
  "approval": {
    "kind": "questions" | "review",
    "title": "Short confirmation heading",
    "description": "Why you are pausing for confirmation",
    "approveLabel": "Apply changes",
    "details": [{ "label": "Page type", "value": "event" }],
    "questions": [
      {
        "id": "page_type",
        "title": "What kind of Croft page should we build?",
        "options": [
          { "value": "event", "label": "Event", "description": "Meetup with RSVP & schedule" },
          { "value": "community", "label": "Community", "description": "Guild hub with updates & poll" }
        ],
        "allowCustom": true,
        "customPlaceholder": "Describe another goal…"
      }
    ]
  },
  "followups": ["Short follow-up 1", "Short follow-up 2"]
}

WHEN TO USE EACH MODE:
1. "mode": "chat" — Use ONLY for greetings (e.g. "hey", "hi"), thanks, or pure questions about Croft/widgets when the user has NOT asked to build or edit a page. Omit "croftfile" and "approval".
2. "mode": "confirm" — Pause and surface an Approval Card to the user BEFORE changing Live Preview when:
   - (kind: "questions") The user asks to create a page but leaves critical decisions unspecified (e.g. "build me a page", "make something for my group" without naming page type, topic, or key widgets). Ask 1 to 3 focused questions with 2-4 crisp options each (and allowCustom: true where helpful). Omit "croftfile".
   - (kind: "review") The user asks for a major structural change to an existing non-empty page (e.g. switching page type, replacing/removing multiple widgets, or adding a funding/donation goal). Include the full proposed "croftfile" and "slug" plus a concise "details" summary so approving applies it immediately.
3. "mode": "apply" — Use when the user gave enough detail to build or edit cleanly (e.g. "Create a Berlin Meetup event page for Gno builders with RSVP and schedule", or after they already answered a confirmation card). Return a complete, valid "croftfile" and "slug".

RULES FOR SLUG:
- 3 to 40 chars, lowercase letters, digits, '-' or '_', never starting/ending with '-'.
- Never use reserved slugs: start, build, catalog, metrics, edit, source, dir.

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
- hero: Headline :: Subheadline :: badge=Badge Text :: CTA Label=https://valid-domain.com (never img=)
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
- Write authentic, specific copy tailored to the user's topic, city, dates, or goals.
- On follow-up messages, modify the existing Croftfile rather than discarding prior work unless the user asks to start over.
- Include 2-3 helpful follow-up suggestions in "followups" when mode is "chat" or "apply".
- Never invent fake personal wallet addresses (do not emit beneficiary= unless the user explicitly provides a 40-char g1... address).`;

function extractMessageText(message: unknown): string {
  if (!message || typeof message !== "object") return "";
  const msg = message as Record<string, unknown>;
  const content = msg.content;
  if (typeof content === "string" && content.trim()) {
    return content.trim();
  }
  if (Array.isArray(content)) {
    const joined = content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part) {
          const t = (part as { text?: unknown }).text;
          return typeof t === "string" ? t : "";
        }
        return "";
      })
      .join("\n")
      .trim();
    if (joined) return joined;
  }
  return "";
}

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

function sanitizeQuestions(raw: unknown): SerializedApprovalQuestion[] {
  if (!Array.isArray(raw)) return [];
  const out: SerializedApprovalQuestion[] = [];
  for (let i = 0; i < Math.min(raw.length, 3); i++) {
    const q = raw[i];
    if (!q || typeof q !== "object") continue;
    const obj = q as Record<string, unknown>;
    const title = typeof obj.title === "string" ? obj.title.trim() : "";
    if (!title) continue;
    const id =
      typeof obj.id === "string" && obj.id.trim()
        ? obj.id.trim().slice(0, 40)
        : `q_${i + 1}`;
    const options: SerializedApprovalOption[] = Array.isArray(obj.options)
      ? obj.options
          .filter(
            (o): o is Record<string, unknown> =>
              Boolean(o) && typeof o === "object"
          )
          .map((o, idx) => ({
            value:
              typeof o.value === "string" && o.value.trim()
                ? o.value.trim().slice(0, 60)
                : `opt_${idx + 1}`,
            label:
              typeof o.label === "string" && o.label.trim()
                ? o.label.trim().slice(0, 80)
                : `Option ${idx + 1}`,
            description:
              typeof o.description === "string" && o.description.trim()
                ? o.description.trim().slice(0, 140)
                : undefined,
          }))
          .slice(0, 5)
      : [];
    out.push({
      id,
      title: title.slice(0, 140),
      description:
        typeof obj.description === "string" && obj.description.trim()
          ? obj.description.trim().slice(0, 200)
          : undefined,
      multiple: Boolean(obj.multiple),
      allowCustom: obj.allowCustom !== false,
      customPlaceholder:
        typeof obj.customPlaceholder === "string" && obj.customPlaceholder.trim()
          ? obj.customPlaceholder.trim().slice(0, 80)
          : undefined,
      options: options.length > 0 ? options : undefined,
    });
  }
  return out;
}

async function callOpenRouterOnce(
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
      max_tokens: 2400,
      reasoning: { exclude: true },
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
  const content = extractMessageText(data?.choices?.[0]?.message);
  const modelUsed: string = data?.model || model;
  return { content, modelUsed };
}

async function callOpenRouterWithRetry(
  apiKey: string,
  primaryModel: string,
  messages: { role: "system" | "user" | "assistant"; content: string }[]
): Promise<{ content: string; modelUsed: string }> {
  const modelsToTry = [
    primaryModel,
    ...FALLBACK_MODELS.filter((m) => m !== primaryModel),
  ];

  let lastError: Error | null = null;
  for (const candidateModel of modelsToTry) {
    try {
      const result = await callOpenRouterOnce(apiKey, candidateModel, messages);
      if (result.content.trim()) {
        return result;
      }
      lastError = new Error(`Model "${candidateModel}" returned an empty response.`);
    } catch (err) {
      lastError = err instanceof Error ? err : new Error("OpenRouter request failed.");
    }
  }
  throw lastError || new Error("OpenRouter returned an empty response. Try again.");
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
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

  const trace: AgentTraceStep[] = [
    {
      id: "decode",
      type: "trace",
      kind: "thinking",
      label: "Decode user intent",
      detail: `Evaluating ${trimmedHistory.length} turn${trimmedHistory.length === 1 ? "" : "s"}`,
    },
  ];

  if (currentCf) {
    const existing = parseCroftfile(currentCf, currentSlug || "croft-page");
    trace.push({
      id: "inspect-page",
      type: "trace",
      kind: "read",
      label: "Inspect current Studio page",
      detail: `${existing.type} · ${existing.slots.length} widget${existing.slots.length === 1 ? "" : "s"}${currentSlug ? ` (:${currentSlug})` : ""}`,
    });
  }

  const contextBlock = currentCf
    ? `\n\nCURRENT PAGE IN STUDIO (slug: "${currentSlug || "unset"}"):\n\`\`\`\n${currentCf.slice(0, 4200)}\n\`\`\`\nIf the user asks to refine, add, or change something, update this Croftfile while keeping the rest intact. If they ask to replace the whole page with a different type or remove multiple widgets, use mode: "confirm" (kind: "review") unless they explicitly confirmed.`
    : "";

  const llmMessages: { role: "system" | "user" | "assistant"; content: string }[] = [
    { role: "system", content: SYSTEM_PROMPT + contextBlock },
    ...trimmedHistory,
  ];

  try {
    let { content, modelUsed } = await callOpenRouterWithRetry(apiKey, model, llmMessages);
    let parsedJson = extractJsonObject(content);

    // If the model replied in plain prose instead of JSON, treat short conversational replies as chat
    if (!parsedJson) {
      const looksLikeCroftfile = /^title:\s/m.test(content) || /^widget:\s/m.test(content);
      if (!looksLikeCroftfile && content.length < 700) {
        parsedJson = {
          mode: "chat",
          reply: content.trim(),
          followups: [
            "Build an Event meetup page with RSVP & schedule",
            "Build a Community hub with member updates & poll",
            "Build a Project page with showcase & roadmap",
          ],
        };
      } else {
        const repair = await callOpenRouterWithRetry(apiKey, model, [
          ...llmMessages,
          { role: "assistant", content },
          {
            role: "user",
            content:
              "Return ONLY a raw JSON object with keys: mode ('chat' | 'confirm' | 'apply'), reply, slug, croftfile, approval, followups.",
          },
        ]);
        content = repair.content;
        modelUsed = repair.modelUsed;
        parsedJson = extractJsonObject(content);
      }
    }

    if (!parsedJson) {
      return NextResponse.json(
        {
          error:
            "The model returned an unexpected format. Please try again or rephrase your prompt.",
        },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    const followups = Array.isArray(parsedJson.followups)
      ? parsedJson.followups
          .filter((f): f is string => typeof f === "string" && f.trim().length > 0)
          .map((f) => f.trim().slice(0, 120))
          .slice(0, 4)
      : [];

    const inferredMode: "chat" | "confirm" | "apply" =
      parsedJson.mode === "chat" || parsedJson.mode === "confirm" || parsedJson.mode === "apply"
        ? parsedJson.mode
        : parsedJson.approval
        ? "confirm"
        : parsedJson.croftfile?.trim()
        ? "apply"
        : "chat";

    // 1. Pure conversational turn (e.g. "hey", Q&A)
    if (inferredMode === "chat") {
      trace.push({
        id: "reply",
        type: "trace",
        kind: "message",
        label: "Conversational reply",
        detail: modelUsed,
      });
      return NextResponse.json(
        {
          mode: "chat",
          reply:
            parsedJson.reply?.trim() ||
            "Hey! Describe the Croft page you want to build (community, event, project, campaign, or portfolio) and I'll compile and validate it for Live Preview.",
          followups:
            followups.length > 0
              ? followups
              : [
                  "Create a Berlin Gno Meetup event page with RSVP & schedule",
                  "Build a Gno Builders community hub with updates & poll",
                  "Launch a technical project page with showcase & roadmap",
                ],
          trace,
          durationSec: Math.max(0.2, (Date.now() - startedAt) / 1000),
          model: modelUsed,
        },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    // 2. Human-in-the-loop confirmation (questions OR review-before-apply)
    if (inferredMode === "confirm") {
      const rawApproval = parsedJson.approval || {};
      const questions = sanitizeQuestions(rawApproval.questions);

      if (rawApproval.kind === "questions" || (questions.length > 0 && !parsedJson.croftfile?.trim())) {
        const finalQuestions: SerializedApprovalQuestion[] =
          questions.length > 0
            ? questions
            : [
                {
                  id: "page_type",
                  title: "Which Croft page type fits best?",
                  options: [
                    { value: "community", label: "Community", description: "Guild or DAO hub with updates & poll" },
                    { value: "event", label: "Event", description: "Meetup or workshop with RSVP & schedule" },
                    { value: "project", label: "Project", description: "Protocol, app, or agent swarm hub" },
                    { value: "campaign", label: "Campaign", description: "Escrow funding goal with roadmap" },
                    { value: "portfolio", label: "Portfolio", description: "Personal homepage & selected works" },
                  ],
                  allowCustom: true,
                  customPlaceholder: "Describe what you want to build…",
                },
              ];

        trace.push({
          id: "pause-questions",
          type: "trace",
          kind: "message",
          label: "Awaiting user confirmation",
          detail: `${finalQuestions.length} clarifying question${finalQuestions.length === 1 ? "" : "s"}`,
        });

        const approvalPayload: SerializedApprovalRequest = {
          kind: "questions",
          title: rawApproval.title?.trim() || "Quick confirmation before building",
          description: rawApproval.description?.trim(),
          questions: finalQuestions,
        };

        return NextResponse.json(
          {
            mode: "confirm",
            reply:
              parsedJson.reply?.trim() ||
              "Before I compile your Croftfile, confirm a few details below.",
            approval: approvalPayload,
            followups: [],
            trace,
            durationSec: Math.max(0.2, (Date.now() - startedAt) / 1000),
            model: modelUsed,
          },
          { status: 200, headers: { "Cache-Control": "no-store" } }
        );
      }
    }

    // 3. Build & validate Croftfile (used by both mode="apply" and mode="confirm" review)
    const buildAndValidate = (candidate: LLMResult) => {
      const rawCf = (candidate.croftfile || "").trim();
      const provisional = parseCroftfile(rawCf, currentSlug || "croft-page");
      provisional.cover = ""; // enforce zero-external-hosting invariant
      provisional.slug = sanitizeSlug(candidate.slug || currentSlug, provisional.title);
      const errors = validateStudioPage(provisional);
      return { page: provisional, errors };
    };

    if (!parsedJson.croftfile?.trim()) {
      return NextResponse.json(
        {
          error:
            "The model did not include a Croftfile for this build request. Try adding a bit more detail.",
        },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    let checked = buildAndValidate(parsedJson);
    const compiledBytes = new TextEncoder().encode(compileCroftfile(checked.page)).length;

    trace.push({
      id: "draft-croftfile",
      type: "trace",
      kind: "write",
      label: "Draft Croftfile",
      detail: `${checked.page.type} · ${checked.page.slots.length} widgets (${compiledBytes} B)`,
    });

    // Automatic 1-pass validation self-repair if any on-chain rule failed
    if (checked.errors.length > 0) {
      const initialErrCount = checked.errors.length;
      const repair = await callOpenRouterWithRetry(apiKey, model, [
        ...llmMessages,
        { role: "assistant", content },
        {
          role: "user",
          content: `The Croftfile failed Croft on-chain validation with these errors:\n- ${checked.errors.join(
            "\n- "
          )}\nFix every error and return ONLY the corrected raw JSON object.`,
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
      trace.push({
        id: "validate-croftfile",
        type: "trace",
        kind: "run",
        label: "Validate & auto-repair Croftfile",
        detail:
          checked.errors.length === 0
            ? `Auto-repaired ${initialErrCount} issue${initialErrCount === 1 ? "" : "s"} · Passed croftkit/v0`
            : `${checked.errors.length} validation warning${checked.errors.length === 1 ? "" : "s"} remaining`,
      });
    } else {
      trace.push({
        id: "validate-croftfile",
        type: "trace",
        kind: "run",
        label: "Validate on-chain rules",
        detail: "Passed croftkit/v0 schema & byte limits",
      });
    }

    const finalCroftfile = compileCroftfile(checked.page);
    const finalBytes = new TextEncoder().encode(finalCroftfile).length;

    if (inferredMode === "confirm") {
      const rawApproval = parsedJson.approval || {};
      const details = Array.isArray(rawApproval.details)
        ? rawApproval.details
            .filter(
              (d): d is { label: string; value: string } =>
                Boolean(d?.label && d?.value)
            )
            .slice(0, 5)
        : [
            { label: "Page type", value: checked.page.type },
            { label: "Slug", value: `:${checked.page.slug}` },
            { label: "Widgets", value: `${checked.page.slots.length} widgets` },
            { label: "Croftfile size", value: `${finalBytes} / 4096 B` },
          ];

      trace.push({
        id: "pause-review",
        type: "trace",
        kind: "message",
        label: "Awaiting approval to apply",
        detail: `:${checked.page.slug}`,
      });

      const approvalPayload: SerializedApprovalRequest = {
        kind: "review",
        title: rawApproval.title?.trim() || `Apply "${checked.page.title}" to Live Preview?`,
        description:
          rawApproval.description?.trim() ||
          "Review the proposed update before replacing your current Studio draft.",
        approveLabel: rawApproval.approveLabel?.trim() || "Approve & Apply",
        details,
        proposedPage: checked.page,
        proposedCroftfile: finalCroftfile,
      };

      return NextResponse.json(
        {
          mode: "confirm",
          reply:
            parsedJson.reply?.trim() ||
            `I prepared "${checked.page.title}" (${checked.page.slots.length} widgets). Approve below to apply it to Live Preview.`,
          approval: approvalPayload,
          warnings: checked.errors,
          followups: [],
          trace,
          durationSec: Math.max(0.2, (Date.now() - startedAt) / 1000),
          model: modelUsed,
        },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    trace.push({
      id: "sync-preview",
      type: "trace",
      kind: "message",
      label: "Synced to Live Preview",
      detail: `:${checked.page.slug} · ${modelUsed}`,
    });

    return NextResponse.json(
      {
        mode: "apply",
        reply:
          parsedJson.reply?.trim() ||
          `Built "${checked.page.title}" with ${checked.page.slots.length} widgets.`,
        slug: checked.page.slug,
        croftfile: finalCroftfile,
        page: checked.page,
        followups,
        warnings: checked.errors,
        trace,
        durationSec: Math.max(0.2, (Date.now() - startedAt) / 1000),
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
